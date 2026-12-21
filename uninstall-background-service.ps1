#Requires -RunAsAdministrator
$ErrorActionPreference = "Stop"

$taskName = "Association Workbench 2.0"
$firewallRuleName = "Association Workbench Port 2404"
$firewallRulePort80 = "Association Workbench Port 80"

$task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($task) {
  Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
  Write-Host "Removed scheduled task: $taskName"
} else {
  Write-Host "Scheduled task not found: $taskName"
}

& netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=80 2>$null | Out-Null

foreach ($ruleName in @($firewallRuleName, $firewallRulePort80)) {
  $rule = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
  if ($rule) {
    Remove-NetFirewallRule -DisplayName $ruleName -Confirm:$false
    Write-Host "Removed firewall rule: $ruleName"
  }
}
