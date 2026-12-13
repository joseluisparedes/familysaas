const MEMBER_SLOTS = [1, 2, 3, 4] as const;

export function getMemberColorSlot(identifier: string): 1 | 2 | 3 | 4 {
  if (!identifier) return 1;
  let hash = 0;
  for (let i = 0; i < identifier.length; i += 1) {
    hash = (hash * 31 + identifier.charCodeAt(i)) >>> 0;
  }
  return MEMBER_SLOTS[hash % MEMBER_SLOTS.length];
}

interface MemberBadgeProps {
  name: string;
  identifier?: string;
  prefix?: string;
  className?: string;
}

export function MemberBadge({
  name,
  identifier,
  prefix,
  className = "",
}: MemberBadgeProps) {
  const slot = getMemberColorSlot(identifier ?? name);
  return (
    <span
      style={{
        backgroundColor: `var(--member-${slot}-bg)`,
        color: `var(--member-${slot}-text)`,
      }}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-display text-[11px] font-semibold ${className}`}
    >
      {prefix ? `${prefix} ${name}` : name}
    </span>
  );
}
