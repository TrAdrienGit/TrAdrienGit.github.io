# A window with one button, which opens the local site, then closes it. Started by site.cmd (Windows only).
# Astro itself starts and stops the server, so a site started from a terminal is recognised too.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$title = 'Site Portfolio'

# The project may be on a removable drive: once the site is closed, nothing here may keep that drive busy.
Set-Location $env:SystemRoot
[Environment]::CurrentDirectory = $env:SystemRoot

# One window at a time: a second double-click brings back the first one.
$isFirst = $false
$mutex = New-Object Threading.Mutex($true, 'Local\portfolio-site-button', [ref]$isFirst)
if (-not $isFirst) {
  [void](New-Object -ComObject WScript.Shell).AppActivate($title)
  exit
}

Add-Type -AssemblyName PresentationFramework
$window = [Windows.Markup.XamlReader]::Parse(@'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Width="460" SizeToContent="Height" ResizeMode="CanMinimize" WindowStartupLocation="CenterScreen"
        Background="#FFFFFF" Foreground="#0F1013" FontFamily="Segoe UI Variable Text, Segoe UI" FontSize="15" UseLayoutRounding="True">
  <Window.Resources>
    <Style TargetType="Button">
      <Setter Property="Foreground" Value="#FFFFFF"/>
      <Setter Property="Cursor" Value="Hand"/>
      <Setter Property="FocusVisualStyle" Value="{x:Null}"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="ring" CornerRadius="6" Padding="3" BorderThickness="2" BorderBrush="Transparent">
              <Border x:Name="face" CornerRadius="3" Background="{TemplateBinding Background}">
                <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
              </Border>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="face" Property="Opacity" Value=".86"/></Trigger>
              <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="ring" Property="BorderBrush" Value="#0F1013"/></Trigger>
              <Trigger Property="IsEnabled" Value="False"><Setter TargetName="face" Property="Background" Value="#5B5F6B"/></Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
  </Window.Resources>
  <StackPanel Margin="34,28,34,28">
    <TextBlock x:Name="state" FontSize="30" FontWeight="Bold" TextWrapping="Wrap" AutomationProperties.LiveSetting="Polite"/>
    <TextBlock x:Name="detail" Margin="0,6,0,20" MinHeight="22" TextWrapping="Wrap" Foreground="#4A4E59"/>
    <Button x:Name="toggle" Height="78" Margin="-5,0" FontSize="22" FontWeight="SemiBold" IsDefault="True"/>
    <TextBlock Margin="0,18,0,0" FontSize="14" Foreground="#4A4E59" TextWrapping="Wrap" Text="Fermer cette fenêtre ferme aussi le site."/>
  </StackPanel>
</Window>
'@)
$window.Title = $title
$window.Icon = [Windows.Media.Imaging.BitmapFrame]::Create([Uri]"$root\assets\site.ico", 'None', 'OnLoad')
$state = $window.FindName('state')
$detail = $window.FindName('detail')
$toggle = $window.FindName('toggle')

$script:site = $null    # What Astro wrote about the running server: pid, port, url.
$script:task = $null    # The Astro command in progress.
$script:opening = $false

function Get-Site {
  try { $lock = Get-Content "$root\.astro\dev.json" -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return }
  # The file outlives a server that was killed, and its number may since belong to another program.
  $process = Get-Process -Id $lock.pid -ErrorAction SilentlyContinue
  $listeners = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
  if ($process -and $process.ProcessName -eq 'node' -and $listeners.Port -contains $lock.port) { $lock }
}

function Start-Astro([string]$command) {
  $info = New-Object Diagnostics.ProcessStartInfo 'node', "`"$root\node_modules\astro\bin\astro.mjs`" $command"
  $info.WorkingDirectory = $root
  $info.UseShellExecute = $false
  $info.CreateNoWindow = $true
  [Diagnostics.Process]::Start($info)
}

function Show-State([string]$message, [string]$label, [string]$explanation = '') {
  $state.Text = $message
  $toggle.Content = $label
  $toggle.IsEnabled = -not $script:task
  $detail.Text = $explanation
}

function Show-Site {
  $toggle.Background = if ($script:site) { '#0F1013' } else { '#1A33D6' }
  if (-not $script:site) { return Show-State 'Le site est fermé' 'Ouvrir le site' "Il s'affichera dans le navigateur." }
  Show-State 'Le site est ouvert' 'Fermer le site'
  # The address stays at hand, for a tab closed too soon.
  $link = New-Object Windows.Documents.Hyperlink (New-Object Windows.Documents.Run $script:site.url)
  $link.Add_Click({ Start-Process $script:site.url })
  $detail.Inlines.Clear()
  $detail.Inlines.Add($link)
}

function Open-Site {
  if (-not (Get-Command node -CommandType Application -ErrorAction SilentlyContinue)) {
    return Show-State "Le site n'a pas démarré" 'Réessayer' "Node.js n'est pas installé sur cet ordinateur."
  }
  if (-not (Test-Path "$root\node_modules\astro")) {
    return Show-State "Le site n'a pas démarré" 'Réessayer' 'Installation incomplète : lancer « npm install » dans le dossier du projet.'
  }
  $script:opening = $true
  $script:task = Start-Astro 'dev --background'
  Show-State 'Le site démarre…' 'Ouverture…'
}

function Close-Site {
  $script:opening = $false
  $script:task = Start-Astro 'dev stop'
  Show-State 'Le site se ferme…' 'Fermeture…'
}

function Complete-Task {
  $script:task = $null
  $script:site = Get-Site
  if ($script:opening -and -not $script:site) {
    return Show-State "Le site n'a pas démarré" 'Réessayer' 'La raison est écrite dans le fichier .astro\dev.log du projet.'
  }
  Show-Site
  if ($script:opening) { Start-Process $script:site.url }
  elseif ($script:site) { $detail.Text = "Le site n'a pas pu être fermé. Réessayer dans un instant." }
}

$toggle.Add_Click({ if ($script:site) { Close-Site } else { Open-Site } })

$timer = New-Object Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromMilliseconds(300)
$timer.Add_Tick({
  if ($script:task) {
    if ($script:task.HasExited) { Complete-Task }
  } elseif ($script:site -and -not (Get-Process -Id $script:site.pid -ErrorAction SilentlyContinue)) {
    $script:site = $null
    Show-Site
  }
})

# The site may have been started or stopped elsewhere in the meantime.
$window.Add_Activated({
  if ($script:task) { return }
  $found = Get-Site
  if ($found.pid -ne $script:site.pid) { $script:site = $found; Show-Site }
})
$window.Add_Closing({
  $timer.Stop()
  $window.Hide()
  if ($script:task) { [void]$script:task.WaitForExit(40000) }
  if (Get-Site) { [void](Start-Astro 'dev stop').WaitForExit(15000) }
})

$script:site = Get-Site
Show-Site
$window.Add_ContentRendered({ [void]$window.Activate() })
$timer.Start()
[void]$window.ShowDialog()
$mutex.ReleaseMutex()
