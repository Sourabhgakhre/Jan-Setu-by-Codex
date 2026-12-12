'use client';
import { useEffect, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import type { Solution } from '@jansetu/shared';
import { API_URL } from '@/lib/api';
export function SolutionsList({ challengeId }: { challengeId: string }) {
  const [items, setItems] = useState<Solution[]>([]);
  useEffect(() => { fetch(`${API_URL}/challenges/${challengeId}/solutions`, { cache: 'no-store' }).then(r => r.ok ? r.json() as Promise<{data:Solution[]}> : {data:[]}).then(result=>setItems(result.data??[])).catch(() => { try { setItems((JSON.parse(localStorage.getItem('jansetu-solutions') || '[]') as Solution[]).filter(x => x.challengeId === challengeId && x.status === 'SELECTED')); } catch { setItems([]); } }); }, [challengeId]);
  return <div style={{ marginTop: 32 }}><h2 style={{ fontFamily: 'Georgia,serif', fontSize: 24, color: 'var(--navy)', fontWeight: 500 }}>Ideas from the community</h2>{items.length ? items.map(item => <article className="review-card" key={item.id}><span className="category-tag">{item.status.replaceAll('_', ' ')}</span><h4 style={{ marginTop: 9 }}>{item.title}</h4><p>{item.summary}</p><span className="helper">Shared by {item.submittedBy}</span></article>) : <div className="empty-state" style={{ padding: 24 }}><Lightbulb size={21}/><p style={{ margin: '8px 0 0' }}>No ideas have been shared yet. Your perspective could be the first.</p></div>}</div>;
}
