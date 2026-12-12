'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bell, Menu, X, ArrowUpRight } from 'lucide-react';
import { getDemoUser, saveDemoUser } from '@/lib/demo';
import type { DemoUser } from '@jansetu/shared';
import { ApiError, apiRequest } from '@/lib/api';
export function Header() {
  const [user, setUser] = useState<DemoUser | null>(null); const [open, setOpen] = useState(false);
  useEffect(() => { setUser(getDemoUser()); apiRequest<DemoUser>('/auth/me').then(value=>saveDemoUser(value)).catch(err=>{if(err instanceof ApiError&&err.status===401)saveDemoUser(null)}); const sync = () => setUser(getDemoUser()); const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); }; window.addEventListener('storage', sync); window.addEventListener('jansetu-auth-change', sync); window.addEventListener('keydown', onKeyDown); return () => { window.removeEventListener('storage', sync); window.removeEventListener('jansetu-auth-change', sync); window.removeEventListener('keydown', onKeyDown); }; }, []);
  const logout = async () => { await apiRequest('/auth/logout',{method:'POST'}).catch(()=>undefined); saveDemoUser(null); setUser(null); };
  const nav = <><Link href="/challenges" onClick={() => setOpen(false)}>Explore challenges</Link><Link href="/transparency" onClick={() => setOpen(false)}>Transparency</Link><Link href="/how-it-works" onClick={() => setOpen(false)}>How it works</Link></>;
  return <header className="site-header"><div className="header-inner"><Link href="/" className="brand"><span className="brand-mark" aria-hidden="true">J</span><span>JanSetu<small>Ideas into community impact</small></span></Link><nav id="primary-navigation" className={open ? 'main-nav nav-open' : 'main-nav'} aria-label="Primary navigation">{nav}</nav><div className="header-actions">{user ? <><Link className="icon-button" href="/dashboard" aria-label="Notifications and dashboard"><Bell size={18}/></Link><Link className="profile-link" href="/dashboard">{user.name.split(' ')[0]} <span className="role-pill">{user.role.toLowerCase()}</span></Link><button className="text-button" onClick={logout}>Sign out</button></> : <><Link className="text-button desktop-only" href="/login">Log in</Link><Link className="button button-small" href="/login">Join the community <ArrowUpRight size={15}/></Link></>}<button className="menu-button" type="button" onClick={() => setOpen(!open)} aria-label={open ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={open} aria-controls="primary-navigation">{open ? <X aria-hidden="true"/> : <Menu aria-hidden="true"/>}</button></div></div></header>;
}
