; Al desinstalar se quita el arranque con el equipo, si el usuario lo activó. En una actualización se conserva.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Cuerdas Novatas"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "Cuerdas Novatas"
  ${endIf}
!macroend
