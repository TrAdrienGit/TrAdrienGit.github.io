# A window with one button, which opens or closes the site online. Started by site.cmd (Windows only).
# It only shows: tools/online.mjs asks GitHub for the change and says what visitors see.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$title = 'Site Portfolio'
$address = (Get-Content "$root\package.json" -Raw -Encoding UTF8 | ConvertFrom-Json).homepage

# The project may be on a removable drive: this window must not keep that drive busy.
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
    <Button x:Name="toggle" Height="78" Margin="-5,0" FontSize="22" FontWeight="SemiBold"/>
    <TextBlock Margin="0,18,0,0" FontSize="14" Foreground="#4A4E59" TextWrapping="Wrap" Text="Fermer cette fenêtre ne change rien au site."/>
  </StackPanel>
</Window>
'@)
$window.Title = $title
$window.Icon = [Windows.Media.Imaging.BitmapFrame]::Create([Uri]"$root\assets\site.ico", 'None', 'OnLoad')
$state = $window.FindName('state')
$detail = $window.FindName('detail')
$toggle = $window.FindName('toggle')

$script:task = $null    # The question or the change in progress, and what it will print.
$script:answer = $null
$script:target = $null  # The state asked for, or nothing for a simple question.
$script:next = $null    # What the button does: 'open', 'closed', or 'status' to look again.

function Start-Online([string]$command) {
  $info = New-Object Diagnostics.ProcessStartInfo 'node', "`"$root\tools\online.mjs`" $command"
  $info.WorkingDirectory = $env:SystemRoot
  $info.UseShellExecute = $false
  $info.CreateNoWindow = $true
  $info.RedirectStandardOutput = $true
  $info.StandardOutputEncoding = [Text.Encoding]::UTF8
  $script:target = if ($command -eq 'status') { $null } else { $command }
  try { $script:task = [Diagnostics.Process]::Start($info) } catch { return Show-Trouble 'node-missing' }
  $script:answer = $script:task.StandardOutput.ReadToEndAsync()
  $toggle.IsEnabled = $false
}

function Show-State([string]$message, [string]$label, [string]$explanation, [string]$next) {
  $state.Text = $message
  $detail.Text = $explanation
  $toggle.Content = $label
  $toggle.Background = if ($next -eq 'closed') { '#0F1013' } else { '#1A33D6' }
  $toggle.IsEnabled = $true
  $script:next = $next
}

function Add-Link([string]$text, [string]$url) {
  $link = New-Object Windows.Documents.Hyperlink (New-Object Windows.Documents.Run $text)
  $link.NavigateUri = $url
  # A browser keeps a page for ten minutes: the number makes it ask for the current one.
  $link.Add_Click({ param($sender) Start-Process "$($sender.NavigateUri)$(if ("$($sender.NavigateUri)" -eq $address) { "?v=$([DateTimeOffset]::Now.ToUnixTimeSeconds())" })" })
  [void]$detail.Inlines.Add($link)
}

function Show-Trouble([string]$code, [string]$link) {
  $explanation = switch ($code) {
    'no-network' { "Pas de réponse d'internet. Vérifier la connexion, puis réessayer." }
    'gh-missing' { "L'outil GitHub (gh) n'est pas installé sur cet ordinateur." }
    'gh-signed-out' { "L'outil GitHub n'est plus connecté. Dans PowerShell, lancer : gh auth login" }
    'node-missing' { "Node.js n'est pas installé sur cet ordinateur." }
    'too-long' { "GitHub met plus de temps que prévu. Réessayer dans quelques minutes. " }
    'failed' { "GitHub n'a pas pu faire le changement : le site est resté comme avant. " }
    default { "GitHub a refusé la demande. Réessayer dans un instant." }
  }
  Show-State "Ça n'a pas marché" 'Réessayer' $explanation $(if ($script:target) { $script:target } else { 'status' })
  if ($link) { Add-Link 'Voir le détail' $link }
}

function Show-Site([string]$current) {
  switch ($current) {
    'open' { Show-State 'Le site est en ligne' 'Fermer le site' '' 'closed'; $detail.Inlines.Clear(); Add-Link ($address -replace '^https://|/$') $address }
    'closed' { Show-State 'Le site est fermé' 'Ouvrir le site' "Une page d'attente est affichée à sa place." 'open' }
    default { Show-State "Le site n'est pas publié" 'Ouvrir le site' "Rien n'est affiché à son adresse." 'open' }
  }
}

# Also follows a change already being made, for a window closed in the meantime.
function Set-Site([string]$wanted) {
  if ($wanted -eq 'open') { Show-State "Le site s'ouvre…" 'Ouverture…' 'Environ trois minutes. La fenêtre peut être fermée en attendant.' $wanted }
  else { Show-State 'Le site se ferme…' 'Fermeture…' 'Environ une minute. La fenêtre peut être fermée en attendant.' $wanted }
  Start-Online $wanted
}

function Watch-Site {
  Show-State 'Vérification…' 'Un instant…' "Ce que voient les visiteurs en ce moment." 'status'
  Start-Online 'status'
}

function Complete-Task {
  $script:task = $null
  try { $result = $script:answer.Result | ConvertFrom-Json } catch { $result = $null }
  if (-not $result) { return Show-Trouble 'unknown' }
  if ($result.error) { return Show-Trouble $result.error $result.link }
  if ($result.going) { return Set-Site $result.going }
  Show-Site $result.state
}

$toggle.Add_Click({ if ($script:next -eq 'status') { Watch-Site } else { Set-Site $script:next } })

$timer = New-Object Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromMilliseconds(300)
$timer.Add_Tick({ if ($script:task -and $script:task.HasExited -and $script:answer.IsCompleted) { Complete-Task } })

$window.Add_ContentRendered({ [void]$window.Activate() })
Watch-Site
$timer.Start()
[void]$window.ShowDialog()
$mutex.ReleaseMutex()
