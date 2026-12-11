' Unicorns vs Dragons - opens the play button.
' Windows Script Host is optional. Double-click
' "Play Unicorns vs Dragons.bat" if this file does nothing.
Option Explicit

Dim fso, shell, folder, bat

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
bat = folder & "\Play Unicorns vs Dragons.bat"

If Not fso.FileExists(bat) Then
  MsgBox "The play button is missing from this folder.", 48, "Unicorns vs Dragons"
  WScript.Quit 1
End If

' Window style 1: a normal window, so a problem is visible.
shell.Run """" & bat & """", 1, False
