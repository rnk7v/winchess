// Standalone images do not encode whose turn it is. Keep the user's
// preference separate from an inferred turn so it cannot leak to later scans.
export function scanDecision(scan, {preferred='w', tracked=false}={}) {
 if (!['w','b'].includes(preferred)) throw Error('Invalid preferred turn');
 const turns=[...new Set((scan?.turns??[]).filter(t=>t==='w'||t==='b'))];
 const inferred=turns.length===1;
 const turn=inferred?turns[0]:preferred;
 const auto=Boolean(scan?.auto&&scan.valid&&!scan.uncertain&&!scan.assumed&&!scan.conflicting&&!String(scan.variant).startsWith('region:')&&turns.includes(turn));
 return {auto,turn,source:tracked?'history':inferred?'inferred':'assumed'};
}
export const sideLabel=turn=>turn==='b'?'Black':'White';
export function turnNote(source,turn){return source==='history'?'Turn from recorded history.':source==='inferred'?`Only legal side: ${sideLabel(turn)}.`:source==='selected'?`Selected side: ${sideLabel(turn)}.`:`Assuming ${sideLabel(turn)} to move; change the selector if needed.`;}
