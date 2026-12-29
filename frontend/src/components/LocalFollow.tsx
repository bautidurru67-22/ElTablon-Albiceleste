'use client'
import {useSyncExternalStore} from 'react'
import type {Follow} from '@/lib/following'
import styles from './DailyBoard.module.css'
const key='tablon:seguimientos:v1'
let cache:Follow[]=[]
const empty:Follow[]=[]
let raw='';let initialized=false
const listeners=new Set<()=>void>()
const listen=(fn:()=>void)=>{listeners.add(fn);window.addEventListener('storage',fn);return()=>{listeners.delete(fn);window.removeEventListener('storage',fn)}}
function read(){try{const next=localStorage.getItem(key)||'[]';if(!initialized||next!==raw){initialized=true;raw=next;const v:unknown=JSON.parse(next);cache=Array.isArray(v)?v.filter((f):f is Follow=>typeof f?.id==='string'&&typeof f?.name==='string'&&typeof f?.href==='string'&&f.href.startsWith('/')&&!f.href.startsWith('//')):[]}return cache}catch{return cache}}
function save(values:Follow[]){cache=values;try{raw=JSON.stringify(values);localStorage.setItem(key,raw);initialized=true}catch{}listeners.forEach(f=>f())}
export function useFollows(){return useSyncExternalStore(listen,read,()=>empty)}
export function toggleFollow(f:Follow){const current=read();save(current.some(x=>x.id===f.id)?current.filter(x=>x.id!==f.id):[...current,f])}
export default function LocalFollow({item,compact=false}:{item:Follow;compact?:boolean}){
 const values=useFollows(),active=values.some(f=>f.id===item.id)
 return <button type="button" aria-pressed={active} aria-label={(active?'Dejar de seguir ':'Seguir ')+item.name} title={active?'Dejar de seguir':'Seguir'} className={styles.follow} onClick={()=>toggleFollow(item)}><span aria-hidden="true">{active?'★':'☆'}</span>{!compact&&<span>{active?'Siguiendo':'Seguir'}</span>}</button>
}
