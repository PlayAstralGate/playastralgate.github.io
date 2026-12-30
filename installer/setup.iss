; Astral Gate setup wizard. Build: ISCC /DGame=<game folder> /DVersion=2.0.0 setup.iss
#ifndef Version
  #define Version "2.0.0"
#endif
; players only see the first two numbers; the launcher compares the full one in package.json
#define Shown Copy(Version, 1, RPos(".", Version) - 1)
[Setup]
AppId={{6E0B1C52-7B0E-4C53-9A5E-5D0C2A7E14B1}
AppName=Astral Gate
AppVersion={#Shown}
AppVerName=Astral Gate {#Shown}
AppPublisher=PlayAstralGate
AppPublisherURL=https://playastralgate.github.io/
VersionInfoVersion={#Shown}
VersionInfoDescription=Astral Gate Setup
; for this Windows user only, so there is no administrator prompt
PrivilegesRequired=lowest
DefaultDirName={localappdata}\Programs\Astral Gate
DisableWelcomePage=no
DisableDirPage=auto
DisableProgramGroupPage=yes
DisableReadyPage=yes
MinVersion=10.0.17763
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputBaseFilename=Astral-Gate-Setup
Compression=lzma2/max
SolidCompression=yes
LZMAUseSeparateProcess=yes
SetupIconFile=art\icon.ico
UninstallDisplayIcon={app}\Astral Gate.exe
UninstallDisplayName=Astral Gate
; the launcher updates a copy from the zip in place: no uninstaller, no shortcuts, no entry under Installed apps
Uninstallable=not IsPortable
CreateUninstallRegKey=not IsPortable
WizardStyle=modern dark includetitlebar
WizardImageFile=art\side.png
WizardSmallImageFile=art\small.png
WizardBackImageFile=art\back.png
; an open game is closed before an update
CloseApplications=force
RestartApplications=no

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"

[Messages]
WelcomeLabel1=The gate is waiting
WelcomeLabel2=This installs Astral Gate {#Shown} on your PC.%n%nIf you have played before, your heroes, jade and tower progress are kept.
WizardSelectDir=Where should it live?
SelectDirDesc=The suggested folder is fine for most people.
SelectDirLabel3=Astral Gate will be installed in this folder.
SelectDirBrowseLabel=To pick another one, choose Browse.
FinishedHeadingLabel=Astral Gate is ready
FinishedLabel=You can start it from the Start menu at any time.
FinishedLabelNoIcons=You can start it from the Start menu at any time.
ClickFinish=

[InstallDelete]
; clear the previous version's game files, so nothing old is left behind
Type: filesandordirs; Name: "{app}\resources\app"

[Files]
Source: "{#Game}\*"; DestDir: "{app}"; Excludes: "README.txt"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#Game}\README.txt"; DestDir: "{app}"; Flags: ignoreversion; Check: IsPortable

[Icons]
Name: "{userprograms}\Astral Gate"; Filename: "{app}\Astral Gate.exe"; Check: not IsPortable
Name: "{userdesktop}\Astral Gate"; Filename: "{app}\Astral Gate.exe"; Check: WantDesktop

[Run]
Filename: "{app}\Astral Gate.exe"; Description: "Play Astral Gate now"; Flags: nowait postinstall skipifsilent
; an update started by the launcher opens it again
Filename: "{app}\Astral Gate.exe"; Flags: nowait; Check: IsUpdate

[Code]
var Desk: TNewCheckBox;

{ the launcher starts this file with /update=1, and with /portable=1 for a copy from the zip }
function IsUpdate: Boolean;
begin
  Result := ExpandConstant('{param:update|0}') = '1';
end;

function IsPortable: Boolean;
begin
  Result := ExpandConstant('{param:portable|0}') = '1';
end;

function GameWindow(ClassName, Title: String): HWND;
external 'FindWindowW@user32.dll stdcall';

{ how many processes of the copy that is being replaced are still there; Stop ends them }
function Running(Stop: Boolean): Integer;
var Loc, Svc, Found: Variant; Path: String; I: Integer;
begin
  Result := 0;
  try
    Path := ExpandConstant('{app}\Astral Gate.exe');
    StringChangeEx(Path, '\', '\\', True);
    StringChangeEx(Path, '''', '\''', True);
    Loc := CreateOleObject('WbemScripting.SWbemLocator');
    Svc := Loc.ConnectServer('.', 'root\cimv2');
    Found := Svc.ExecQuery('SELECT * FROM Win32_Process WHERE ExecutablePath = ''' + Path + '''');
    Result := Found.Count;
    if Stop then
      for I := 0 to Result - 1 do
        try Found.ItemIndex(I).Terminate(); except end;
  except
    Log('Running: ' + GetExceptionMessage);
  end;
end;

{ The launcher closes itself before an update. A game that is still open is asked to close, and ended if it does not. The save is written at every change, so nothing is lost. }
function PrepareToInstall(var NeedsRestart: Boolean): String;
var I: Integer;
begin
  Result := '';
  for I := 0 to 40 do begin
    if Running(I >= 24) = 0 then begin
      Log('Nothing of this copy is running, after ' + IntToStr(I) + ' looks');
      Exit;
    end;
    if (I = 0) and not IsUpdate then
      if GameWindow('Chrome_WidgetWin_1', 'Astral Gate') <> 0 then
        PostMessage(GameWindow('Chrome_WidgetWin_1', 'Astral Gate'), 16, 0, 0);
    Sleep(250);
  end;
end;

procedure InitializeWizard;
begin
  Desk := TNewCheckBox.Create(WizardForm);
  Desk.Parent := WizardForm.SelectDirPage;
  Desk.Left := WizardForm.DirEdit.Left;
  Desk.Top := WizardForm.DirEdit.Top + WizardForm.DirEdit.Height + ScaleY(20);
  Desk.Width := WizardForm.SelectDirPage.Width - Desk.Left;
  Desk.Height := ScaleY(20);
  Desk.Caption := 'Put a shortcut on the desktop';
  Desk.Checked := True;
  WizardForm.WelcomeLabel1.Font.Color := $7FC8F2;
  WizardForm.FinishedHeadingLabel.Font.Color := $7FC8F2;
end;

procedure CurPageChanged(Page: Integer);
begin
  if Page = wpSelectDir then WizardForm.NextButton.Caption := SetupMessage(msgButtonInstall);
end;

function WantDesktop: Boolean;
begin
  { an update does not bring back a shortcut the player removed }
  Result := Desk.Checked and not IsPortable and not (WizardForm.PrevAppDir <> '');
end;

procedure CurUninstallStepChanged(Step: TUninstallStep);
begin
  if (Step = usPostUninstall) and not UninstallSilent then
    if DirExists(ExpandConstant('{userappdata}\Astral Gate')) then
      if MsgBox('Forget your account on this PC too?' + #13#10#13#10 + 'Choose No to keep it for next time. If you choose Yes, you can only come back to your heroes with your recovery key, or from another PC that is linked to your account.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
        DelTree(ExpandConstant('{userappdata}\Astral Gate'), True, True, True);
end;
