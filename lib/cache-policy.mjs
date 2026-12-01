// Cache only matching exact analysis. Shallow results at long budgets are not reused.
export function cacheable(result){const i=result?.info,s=result?.search;return !!(i&&i.pv?.[0]===result.bestmove&&s&&s.reason!=='stop-move-changed'&&!(s.budgetMs>=1800&&i.depth<8));}
