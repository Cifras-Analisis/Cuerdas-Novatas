//! API mínima para usar homr-rs (https://github.com/pzfreo/homr-rs, port de homr) desde
//! Web Workers. Una instancia "página" analiza la imagen; las instancias "lectoras"
//! segmentan recuadros y leen pentagramas en paralelo, sin memoria compartida.
use homr_rs::braces::MultiStaff;
use homr_rs::decoder::Decoder;
use homr_rs::encoder::Encoder;
use homr_rs::musicxml::{generate_xml_inherited, last_time_signatures, XmlOptions};
use homr_rs::page::{analyse_page, PageMasks};
use homr_rs::preprocess::{
    autocrop, bgr_to_gray, clahe, masks, merge_tiles, postprocess, resize_image, tile_input,
    tile_origins, Bgr,
};
use homr_rs::relations::RelationModels;
use homr_rs::score::{parse_staffs_with, symbol_center, PageMapping};
use homr_rs::segnet::Segnet;
use homr_rs::staff_image::{prepare_staff, to_model_input, StaffMapping};
use homr_rs::systems::repair_systems;
use homr_rs::tokens::{is_lower, Symbol, Vocab};
use homr_rs::warp::Gray;

#[derive(Default)]
struct State {
    segnet: Option<Segnet>,
    encoder: Option<Encoder>,
    decoder: Option<Decoder>,
    pieces: Vec<u8>,
    relations: Vec<u8>,
    gray: Option<Gray>,
    origins: Vec<(i64, i64)>,
    classes: Vec<Vec<u8>>,
    mapping: Option<PageMapping>,
    systems: Vec<MultiStaff>,
    staffs: Vec<Prepared>,
    steps: Vec<Vec<u8>>,
    /// compás vigente al acabar la hoja anterior, por parte
    inherited: Vec<Option<(String, String)>>,
    out: Vec<u8>,
}

struct Prepared {
    input: Vec<f32>,
    mapping: StaffMapping,
}

static mut STATE: Option<State> = None;

#[allow(static_mut_refs)]
fn st() -> &'static mut State {
    // Cada worker usa su propia instancia y un solo hilo.
    unsafe { STATE.get_or_insert_with(State::default) }
}

fn finish(r: Result<i32, String>) -> i32 {
    match r {
        Ok(v) => v,
        Err(e) => {
            st().out = e.into_bytes();
            -1
        }
    }
}

unsafe fn bytes<'a>(p: *const u8, n: usize) -> &'a [u8] {
    std::slice::from_raw_parts(p, n)
}

#[no_mangle]
pub extern "C" fn omr_alloc(len: usize) -> *mut u8 {
    // alineado a 16 bytes para poder leerlo como f32
    unsafe { std::alloc::alloc(std::alloc::Layout::from_size_align(len.max(16), 16).unwrap()) }
}

/// # Safety
/// `p` debe venir de `omr_alloc(len)`.
#[no_mangle]
pub unsafe extern "C" fn omr_free(p: *mut u8, len: usize) {
    std::alloc::dealloc(p, std::alloc::Layout::from_size_align(len.max(16), 16).unwrap())
}

#[no_mangle]
pub extern "C" fn omr_out_ptr() -> *const u8 {
    st().out.as_ptr()
}

#[no_mangle]
pub extern "C" fn omr_out_len() -> usize {
    st().out.len()
}

/// Carga un modelo: 0 segmentación, 1 trozos, 2 relaciones, 3 codificador, 4 decodificador.
/// # Safety
/// `p` apunta a `len` bytes legibles.
#[no_mangle]
pub unsafe extern "C" fn omr_load(kind: u32, p: *const u8, len: usize) -> i32 {
    let data = bytes(p, len);
    let s = st();
    finish((|| {
        match kind {
            0 => s.segnet = Some(Segnet::from_onnx(data)?),
            1 => s.pieces = data.to_vec(),
            2 => s.relations = data.to_vec(),
            3 => s.encoder = Some(Encoder::from_onnx(data)?),
            4 => s.decoder = Some(Decoder::from_onnx(data)?),
            _ => return Err("modelo desconocido".into()),
        }
        Ok(0)
    })())
}

#[no_mangle]
pub extern "C" fn omr_drop_segnet() {
    st().segnet = None;
}

/// Prepara la página (RGBA). Devuelve cuántos recuadros hay que segmentar.
/// # Safety
/// `p` apunta a `w * h * 4` bytes.
#[no_mangle]
pub unsafe extern "C" fn page_begin(p: *const u8, w: usize, h: usize) -> i32 {
    let rgba = bytes(p, w * h * 4);
    let s = st();
    let mut data = Vec::with_capacity(w * h * 3);
    for px in rgba.chunks_exact(4) {
        data.extend_from_slice(&[px[2], px[1], px[0]]);
    }
    let (cropped, crop) = autocrop(&Bgr { h, w, data });
    let gray = clahe(&bgr_to_gray(&resize_image(&cropped)));
    s.origins = tile_origins(gray.h, gray.w);
    s.classes = vec![Vec::new(); s.origins.len()];
    s.mapping = Some(PageMapping {
        cropped: (cropped.h, cropped.w),
        preprocessed: (gray.h, gray.w),
        crop: (crop.0 as f64, crop.1 as f64),
    });
    s.gray = Some(gray);
    s.origins.len() as i32
}

fn put_f32(v: &[f32]) -> i32 {
    let mut out = Vec::with_capacity(v.len() * 4);
    for x in v {
        out.extend_from_slice(&x.to_le_bytes());
    }
    st().out = out;
    v.len() as i32
}

/// Entrada (f32) del recuadro `i`, en `omr_out`.
#[no_mangle]
pub extern "C" fn page_tile(i: usize) -> i32 {
    let s = st();
    let (y, x) = s.origins[i];
    let v = tile_input(s.gray.as_ref().unwrap(), y, x);
    put_f32(&v)
}

/// Segmenta un recuadro (en cualquier instancia con el modelo 0). Clases en `omr_out`.
/// # Safety
/// `p` apunta a `n` f32.
#[no_mangle]
pub unsafe extern "C" fn read_tile(p: *const f32, n: usize) -> i32 {
    let s = st();
    let input = std::slice::from_raw_parts(p, n);
    finish((|| {
        s.out = s.segnet.as_ref().ok_or("falta el modelo de segmentación")?.classes(input)?;
        Ok(s.out.len() as i32)
    })())
}

/// # Safety
/// `p` apunta a `n` bytes.
#[no_mangle]
pub unsafe extern "C" fn page_set_tile(i: usize, p: *const u8, n: usize) {
    st().classes[i] = bytes(p, n).to_vec();
}

/// Con todos los recuadros listos, encuentra los pentagramas. Devuelve cuántos hay.
#[no_mangle]
pub extern "C" fn page_analyse() -> i32 {
    let s = st();
    finish((|| {
        let gray = s.gray.as_mut().ok_or("no hay página")?;
        let (h, w) = (gray.h, gray.w);
        let classes = std::mem::take(&mut s.classes);
        let m = postprocess(masks(&merge_tiles(&classes, h, w), h, w), gray);
        drop(classes);
        let models = RelationModels::from_onnx(&s.pieces, &s.relations)?;
        let pm = PageMasks {
            h,
            w,
            preprocessed: &gray.data,
            notehead: &m.notehead,
            symbols: &m.symbols,
            staff: &m.staff,
            clefs_keys: &m.clefs_keys,
            stem_rests: &m.stems_rest,
        };
        let systems = repair_systems(analyse_page(&pm, &models)?)?;
        if systems.is_empty() {
            return Err("No staffs found".into());
        }
        // Primera pasada: solo se guardan las imágenes, en el orden en que homr las lee.
        let mut prepared: Vec<Prepared> = Vec::new();
        parse_staffs_with(systems.clone(), &mut |_, staff, _, regions| {
            let p = prepare_staff(staff, gray, regions)?;
            prepared.push(Prepared {
                input: to_model_input(&p.canvas),
                mapping: p.mapping,
            });
            Ok(vec![])
        })?;
        s.steps = vec![Vec::new(); prepared.len()];
        s.staffs = prepared;
        s.systems = systems;
        Ok(s.staffs.len() as i32)
    })())
}

/// Dónde empieza el primer pentagrama en la imagen original, en píxeles desde arriba.
#[no_mangle]
pub extern "C" fn page_top() -> i32 {
    let s = st();
    let top = s.systems.iter().flat_map(|m| &m.staffs).map(|x| x.min_y).fold(f64::INFINITY, f64::min);
    match &s.mapping {
        Some(m) if top.is_finite() => m.apply((0.0, top)).1.max(0.0) as i32,
        _ => 0,
    }
}

/// Entrada (f32) del pentagrama `i`, en `omr_out`.
#[no_mangle]
pub extern "C" fn page_staff(i: usize) -> i32 {
    let v = std::mem::take(&mut st().staffs[i].input);
    put_f32(&v)
}

/// Lee un pentagrama. Deja en `omr_out` 32 bytes por símbolo: seis u32 y dos f32.
/// # Safety
/// `p` apunta a `n` f32.
#[no_mangle]
pub unsafe extern "C" fn read_staff(p: *const f32, n: usize) -> i32 {
    let s = st();
    let input = std::slice::from_raw_parts(p, n);
    finish((|| {
        let context = s.encoder.as_ref().ok_or("falta el codificador")?.encode(input)?;
        let steps = s.decoder.as_ref().ok_or("falta el decodificador")?.generate(&context)?;
        let mut out = Vec::with_capacity(steps.len() * 32);
        for step in &steps {
            for t in step.tokens {
                out.extend_from_slice(&(t as u32).to_le_bytes());
            }
            for c in step.attention {
                out.extend_from_slice(&c.to_le_bytes());
            }
        }
        s.out = out;
        Ok(steps.len() as i32)
    })())
}

/// # Safety
/// `p` apunta a `n` bytes de `read_staff`.
#[no_mangle]
pub unsafe extern "C" fn page_set_staff(i: usize, p: *const u8, n: usize) {
    st().steps[i] = bytes(p, n).to_vec();
}

fn symbols_of(raw: &[u8], vocab: &Vocab) -> Vec<Symbol> {
    raw.chunks_exact(32)
        .filter_map(|r| {
            let at = |k: usize| [r[k * 4], r[k * 4 + 1], r[k * 4 + 2], r[k * 4 + 3]];
            let t = std::array::from_fn(|k| u32::from_le_bytes(at(k)) as usize);
            let c = vec![
                f32::from_le_bytes(at(6)) as f64,
                f32::from_le_bytes(at(7)) as f64,
            ];
            vocab.symbol(t, Some(c))
        })
        .collect()
}

/// La página continúa la partitura de este MusicXML: hereda su compás si no trae otro escrito.
/// # Safety
/// `p` apunta a `n` bytes.
#[no_mangle]
pub unsafe extern "C" fn page_continue(p: *const u8, n: usize) {
    st().inherited = last_time_signatures(&String::from_utf8_lossy(bytes(p, n)));
}

/// Une lo leído y deja el MusicXML en `omr_out`.
#[no_mangle]
pub extern "C" fn page_xml() -> i32 {
    let s = st();
    let vocab = Vocab::default();
    finish((|| {
        let mapping = s.mapping.as_ref().ok_or("no hay página")?;
        let (staffs, steps) = (&s.staffs, &s.steps);
        let mut k = 0;
        let voices = parse_staffs_with(s.systems.clone(), &mut |_, _, grand, _| {
            let mut result = symbols_of(&steps[k], &vocab);
            if !grand {
                result.retain(|x| !is_lower(&x.position));
            }
            for x in &mut result {
                if let Some(c) = symbol_center(x) {
                    x.image_coordinates = Some(mapping.apply(staffs[k].mapping.to_page(c)));
                }
            }
            k += 1;
            Ok(result)
        })?;
        s.out = generate_xml_inherited(&voices, "", &s.inherited, XmlOptions::default())?.into_bytes();
        Ok(s.out.len() as i32)
    })())
}

#[no_mangle]
pub extern "C" fn page_end() {
    let s = st();
    s.gray = None;
    s.classes = Vec::new();
    s.staffs = Vec::new();
    s.steps = Vec::new();
    s.systems = Vec::new();
    s.inherited = Vec::new();
    s.out = Vec::new();
}
