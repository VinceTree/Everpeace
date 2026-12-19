// A native local window. The helper writes only the confirmed folder to stdout.
export const windowsFolderPicker = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName PresentationFramework
$labels = $env:EVERPEACE_FOLDER_PICKER_LABELS | ConvertFrom-Json

[xml]$layout = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Width="960" Height="640" MinWidth="720" MinHeight="440" WindowStartupLocation="CenterScreen"
        Topmost="True" Background="#F8FAF9" Foreground="#162321" FontFamily="Segoe UI" FontSize="14" UseLayoutRounding="True">
  <Window.Resources>
    <Style TargetType="Button" x:Key="Action">
      <Setter Property="Background" Value="#FFFFFF" />
      <Setter Property="Foreground" Value="#162321" />
      <Setter Property="BorderBrush" Value="#D6E0DC" />
      <Setter Property="BorderThickness" Value="1" />
      <Setter Property="Padding" Value="14,8" />
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="Surface" Background="{TemplateBinding Background}" BorderBrush="{TemplateBinding BorderBrush}"
                    BorderThickness="{TemplateBinding BorderThickness}" CornerRadius="7" Padding="{TemplateBinding Padding}">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center" />
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="Surface" Property="Opacity" Value="0.83" /></Trigger>
              <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="Surface" Property="BorderBrush" Value="#32A591" /></Trigger>
              <Trigger Property="IsEnabled" Value="False"><Setter TargetName="Surface" Property="Opacity" Value="0.4" /></Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style TargetType="GridViewColumnHeader">
      <Setter Property="Background" Value="#F0F5F2" />
      <Setter Property="BorderBrush" Value="#DDE6E2" />
      <Setter Property="Padding" Value="8,7" />
      <Setter Property="HorizontalContentAlignment" Value="Left" />
      <Setter Property="FontWeight" Value="SemiBold" />
    </Style>
    <Style TargetType="ListViewItem">
      <Setter Property="MinHeight" Value="30" />
      <Setter Property="Padding" Value="8,0" />
      <Setter Property="VerticalContentAlignment" Value="Center" />
    </Style>
    <Style TargetType="TextBox" x:Key="Field">
      <Setter Property="Padding" Value="9,6" />
      <Setter Property="VerticalContentAlignment" Value="Center" />
      <Setter Property="BorderBrush" Value="#D6E0DC" />
      <Setter Property="Background" Value="White" />
    </Style>
    <DataTemplate x:Key="EntryLabel">
      <StackPanel Orientation="Horizontal">
        <TextBlock FontFamily="Segoe MDL2 Assets" Foreground="#24786C" Text="{Binding Icon}" Width="24" VerticalAlignment="Center" />
        <TextBlock Text="{Binding Name}" TextTrimming="CharacterEllipsis" VerticalAlignment="Center" />
      </StackPanel>
    </DataTemplate>
  </Window.Resources>
  <Grid Margin="24,18,24,18">
    <Grid.RowDefinitions>
      <RowDefinition Height="Auto" /><RowDefinition Height="Auto" /><RowDefinition Height="*" /><RowDefinition Height="Auto" />
    </Grid.RowDefinitions>
    <StackPanel Orientation="Horizontal" Margin="0,0,0,14">
      <Border x:Name="Brand" Width="36" Height="36" CornerRadius="9" Background="#173533">
        <Path Fill="#4EC9B0" Stretch="Uniform" Width="20" Height="20" Data="M24 10c1.5 9 5 12.5 14 14-9 1.5-12.5 5-14 14-1.5-9-5-12.5-14-14 9-1.5 12.5-5 14-14Z" />
      </Border>
      <TextBlock x:Name="Heading" Margin="11,0,0,0" VerticalAlignment="Center" FontSize="21" FontWeight="SemiBold" />
    </StackPanel>
    <DockPanel Grid.Row="1" Margin="0,0,0,14">
      <StackPanel DockPanel.Dock="Left" Orientation="Horizontal" Margin="0,0,8,0">
        <Button x:Name="Back" Style="{StaticResource Action}" FontFamily="Segoe MDL2 Assets" Content="&#xE72B;" Margin="0,0,4,0" />
        <Button x:Name="Forward" Style="{StaticResource Action}" FontFamily="Segoe MDL2 Assets" Content="&#xE72A;" Margin="0,0,4,0" />
        <Button x:Name="Up" Style="{StaticResource Action}" FontFamily="Segoe MDL2 Assets" Content="&#xE74A;" />
      </StackPanel>
      <Grid DockPanel.Dock="Right" Width="220" Margin="10,0,0,0">
        <TextBox x:Name="Search" MaxLength="256" Style="{StaticResource Field}" />
        <TextBlock x:Name="SearchHint" Margin="10,0,0,0" VerticalAlignment="Center" Foreground="#647870" IsHitTestVisible="False">
          <TextBlock.Style>
            <Style TargetType="TextBlock">
              <Setter Property="Visibility" Value="Collapsed" />
              <Style.Triggers>
                <MultiDataTrigger>
                  <MultiDataTrigger.Conditions>
                    <Condition Binding="{Binding Text, ElementName=Search}" Value="" />
                    <Condition Binding="{Binding IsKeyboardFocused, ElementName=Search}" Value="False" />
                  </MultiDataTrigger.Conditions>
                  <Setter Property="Visibility" Value="Visible" />
                </MultiDataTrigger>
              </Style.Triggers>
            </Style>
          </TextBlock.Style>
        </TextBlock>
      </Grid>
      <Button x:Name="Go" DockPanel.Dock="Right" Margin="4,0,0,0" Style="{StaticResource Action}" />
      <TextBox x:Name="Address" MaxLength="4096" Style="{StaticResource Field}" />
    </DockPanel>
    <Grid Grid.Row="2">
      <Grid.ColumnDefinitions><ColumnDefinition Width="190" /><ColumnDefinition Width="*" /></Grid.ColumnDefinitions>
      <Border Grid.Column="0" Margin="0,0,14,0" CornerRadius="10" Background="#EAF2EE" Padding="12">
        <DockPanel>
          <TextBlock x:Name="LocationsLabel" DockPanel.Dock="Top" FontWeight="SemiBold" Foreground="#365952" Margin="4,0,0,9" />
          <ListBox x:Name="Locations" Background="Transparent" BorderThickness="0" ItemTemplate="{StaticResource EntryLabel}"
                   ScrollViewer.HorizontalScrollBarVisibility="Disabled" />
        </DockPanel>
      </Border>
      <Border Grid.Column="1" Background="White" CornerRadius="10" BorderBrush="#DDE6E2" BorderThickness="1" Padding="6">
        <ListView x:Name="Entries" Background="Transparent" BorderThickness="0" SelectionMode="Single">
          <ListView.View>
            <GridView>
              <GridViewColumn Width="280" CellTemplate="{StaticResource EntryLabel}" />
              <GridViewColumn Width="150" DisplayMemberBinding="{Binding Modified}" />
              <GridViewColumn Width="110" DisplayMemberBinding="{Binding Kind}" />
              <GridViewColumn Width="85" DisplayMemberBinding="{Binding Size}" />
            </GridView>
          </ListView.View>
        </ListView>
      </Border>
    </Grid>
    <DockPanel Grid.Row="3" Margin="0,14,0,0">
      <StackPanel DockPanel.Dock="Right" Orientation="Horizontal">
        <Button x:Name="Cancel" IsCancel="True" Style="{StaticResource Action}" MinWidth="86" Margin="0,0,8,0" />
        <Button x:Name="Open" Style="{StaticResource Action}" MinWidth="120" Background="#17675A" BorderBrush="#17675A" Foreground="White" />
      </StackPanel>
      <TextBlock x:Name="Status" VerticalAlignment="Center" TextWrapping="Wrap" Foreground="#48615A" Margin="0,0,12,0" />
    </DockPanel>
  </Grid>
</Window>
'@
$window = [Windows.Markup.XamlReader]::Load([Xml.XmlNodeReader]::new($layout))
$window.Title = $labels.title
$controls = @{}
foreach ($name in 'Brand','Heading','Back','Forward','Up','Search','SearchHint','Address','Go','LocationsLabel','Locations','Entries','Cancel','Open','Status') {
  $controls[$name] = $window.FindName($name)
}
$controls.Heading.Text = $labels.heading
$controls.LocationsLabel.Text = $labels.locations
$controls.Open.Content = $labels.open
$controls.Cancel.Content = $labels.cancel
$controls.Go.Content = $labels.go
$controls.SearchHint.Text = $labels.search
foreach ($name in 'Back','Forward','Up','Search','Address') {
  $nameLabel = $labels.($name.ToLowerInvariant())
  [Windows.Automation.AutomationProperties]::SetName($controls[$name], $nameLabel)
  $controls[$name].ToolTip = $nameLabel
}
$headers = @($labels.name,$labels.modified,$labels.type,$labels.size)
for ($i = 0; $i -lt $headers.Count; $i++) { $controls.Entries.View.Columns[$i].Header = $headers[$i] }

$folderIcon = [string][char]0xE8B7
$fileIcon = [string][char]0xE8A5
$driveIcon = [string][char]0xEDA2
$allowedDrives = @('Fixed','Removable','Ram')
$state = @{
  path = $null; chosen = $null; rows = @(); limited = $false; updating = $false
  back = [Collections.Generic.Stack[string]]::new()
  forward = [Collections.Generic.Stack[string]]::new()
}

function Show-Entries {
  $query = $controls.Search.Text.Trim()
  $controls.Entries.ItemsSource = @($state.rows | Where-Object {
    !$query -or $_.Name.IndexOf($query, [StringComparison]::CurrentCultureIgnoreCase) -ge 0
  })
  $controls.Status.Text = if (!$controls.Entries.Items.Count) { $labels.empty }
    elseif ($state.limited) { $labels.limited } else { $state.path }
}

function Update-OpenButton {
  $row = $controls.Entries.SelectedItem
  $controls.Open.IsEnabled = $null -ne $state.path -and $controls.Address.Text -eq $state.path -and (!$row -or $row.Directory)
}

function Open-Location([string]$requested, [string]$direction = '') {
  try {
    if ($requested -notmatch '^[A-Za-z]:[/\\]') { throw 'Expected local folder' }
    $location = [IO.DirectoryInfo]::new($requested)
    $drive = [IO.DriveInfo]::new($location.Root.FullName)
    if ($drive.DriveType.ToString() -notin $allowedDrives) { throw 'Expected local drive' }
    $rows = [Collections.Generic.List[object]]::new()
    $limited = $false
    foreach ($entry in $location.EnumerateFileSystemInfos()) {
      if ($rows.Count -eq 5000) { $limited = $true; break }
      if ($entry.Attributes -band ([IO.FileAttributes]::Hidden -bor [IO.FileAttributes]::System)) { continue }
      $directory = $entry -is [IO.DirectoryInfo]
      $rows.Add([pscustomobject]@{
        Name=$entry.Name; Path=$entry.FullName; Directory=$directory; Icon=$(if ($directory) { $folderIcon } else { $fileIcon })
        Kind=$(if ($directory) { $labels.folder } elseif ($entry.Extension) { $entry.Extension.TrimStart('.').ToUpperInvariant() } else { $labels.file })
        Modified=$entry.LastWriteTime.ToString('g')
        Size=$(if (!$directory) { '{0:N0} KB' -f [Math]::Ceiling($entry.Length / 1KB) } else { '' })
      })
    }
    if ($location.FullName -ne $state.path -and $state.path) {
      switch ($direction) {
        'back' { [void]$state.back.Pop(); $state.forward.Push($state.path) }
        'forward' { [void]$state.forward.Pop(); $state.back.Push($state.path) }
        default { $state.back.Push($state.path); $state.forward.Clear() }
      }
    }
    $state.path = $location.FullName
    $state.rows = @($rows | Sort-Object -Property @{ Expression='Directory'; Descending=$true },'Name')
    $state.limited = $limited
    $state.updating = $true
    $controls.Address.Text = $state.path
    if ($direction -ne 'refresh') { $controls.Search.Clear() }
    $state.updating = $false
    Show-Entries
    $controls.Back.IsEnabled = $state.back.Count -gt 0
    $controls.Forward.IsEnabled = $state.forward.Count -gt 0
    $controls.Up.IsEnabled = $null -ne $location.Parent
    Update-OpenButton
  } catch {
    $controls.Status.Text = $labels.unavailable
  }
}

function Open-SelectedDirectory {
  $selected = $controls.Entries.SelectedItem
  if ($selected -and $selected.Directory) { Open-Location $selected.Path }
}

$places = @(
  @{ Name=$labels.home; Path=[Environment]::GetFolderPath('UserProfile'); Icon=[string][char]0xE80F }
  @{ Name=$labels.desktop; Path=[Environment]::GetFolderPath('DesktopDirectory'); Icon=[string][char]0xE7F4 }
  @{ Name=$labels.documents; Path=[Environment]::GetFolderPath('MyDocuments'); Icon=[string][char]0xE8A5 }
  @{ Name=$labels.pictures; Path=[Environment]::GetFolderPath('MyPictures'); Icon=[string][char]0xE8B9 }
) | Where-Object { $_.Path -match '^[A-Za-z]:[/\\]' } | ForEach-Object { [pscustomobject]$_ }
foreach ($drive in [IO.DriveInfo]::GetDrives()) {
  if ($drive.DriveType.ToString() -in $allowedDrives) {
    $places += [pscustomobject]@{ Name=$drive.Name.TrimEnd('\'); Path=$drive.RootDirectory.FullName; Icon=$driveIcon }
  }
}
$controls.Locations.ItemsSource = @($places)
$controls.Locations.Add_SelectionChanged({
  if ($controls.Locations.SelectedItem) { Open-Location $controls.Locations.SelectedItem.Path }
})
$controls.Back.Add_Click({ if ($state.back.Count) { Open-Location ($state.back.Peek()) 'back' } })
$controls.Forward.Add_Click({ if ($state.forward.Count) { Open-Location ($state.forward.Peek()) 'forward' } })
$controls.Up.Add_Click({ $parent = [IO.Directory]::GetParent($state.path); if ($parent) { Open-Location $parent.FullName } })
$controls.Search.Add_TextChanged({ if (!$state.updating) { Show-Entries } })
$controls.Address.Add_TextChanged({ Update-OpenButton })
$controls.Go.Add_Click({ Open-Location $controls.Address.Text })
$controls.Address.Add_KeyDown({ param($sender,$event) if ($event.Key -eq 'Enter') { Open-Location $sender.Text; $event.Handled = $true } })
$controls.Entries.Add_SelectionChanged({
  $row = $controls.Entries.SelectedItem
  Update-OpenButton
  if ($row -and $row.Directory) { $controls.Status.Text = $row.Path }
  elseif ($row) { $controls.Status.Text = $labels.folderOnly }
  else { $controls.Status.Text = $state.path }
})
$controls.Entries.Add_MouseDoubleClick({ Open-SelectedDirectory })
$controls.Entries.Add_KeyDown({ param($sender,$event) if ($event.Key -eq 'Enter') { Open-SelectedDirectory; $event.Handled = $true } })
$controls.Open.Add_Click({
  $row = $controls.Entries.SelectedItem
  $chosen = if (!$row) { $state.path } elseif ($row.Directory) { $row.Path }
  if ($chosen -and [IO.Directory]::Exists($chosen)) {
    $state.chosen = $chosen
    $window.DialogResult = $true
  } else { $controls.Status.Text = $labels.unavailable }
})
$window.Add_PreviewKeyDown({
  param($sender,$event)
  if ($event.Key -eq 'L' -and [Windows.Input.Keyboard]::Modifiers -eq 'Control') {
    [void]$controls.Address.Focus()
    $controls.Address.SelectAll()
    $event.Handled = $true
  } elseif ($event.Key -eq 'F5' -and $state.path) { Open-Location $state.path 'refresh'; $event.Handled = $true }
})
$controls.Open.IsEnabled = $false
$controls.Back.IsEnabled = $false
$controls.Forward.IsEnabled = $false
$controls.Up.IsEnabled = $false
Open-Location ([Environment]::GetFolderPath('DesktopDirectory'))
if (!$state.path) { Open-Location ([Environment]::GetFolderPath('UserProfile')) }
$window.Add_ContentRendered({
  $icon = [Windows.Media.Imaging.RenderTargetBitmap]::new(36,36,96,96,[Windows.Media.PixelFormats]::Pbgra32)
  $icon.Render($controls.Brand)
  $window.Icon = [Windows.Media.Imaging.BitmapFrame]::Create($icon)
  [void]$window.Activate()
  [void]$controls.Entries.Focus()
})
if ($window.ShowDialog() -eq $true) { [Console]::WriteLine($state.chosen) }
`;
