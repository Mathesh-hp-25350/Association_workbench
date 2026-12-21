// Known people for a team: rosters, VMDR group owners and anyone already on a support-split rule.
export function getAssigneeOptions(config, team) {
  const names = new Set();
  const add = (list) => (list || []).forEach((n) => n && names.add(String(n).trim().toLowerCase()));
  if (team === "vmdr") {
    add(config?.vmdrDebuggerNames);
    add((config?.vmdrCurrentGroups || []).map((g) => g.assignee));
    add((config?.vmdrDeveloperGroups || []).map((g) => g.assignee));
  } else if (team === "endpoint") {
    add(config?.endpointDebuggerNames);
    add(config?.endpointAssigneeNames);
  } else {
    add(config?.nativeDebuggerNames);
    add(config?.nativeAssigneeNames);
  }
  Object.values(config?.supportSplitRules?.[team] || {}).forEach((rules) => add(rules.map((r) => r.assignee)));
  return [...names].sort();
}
