const prefix='signai-online-data-cache-v1:';

function canUseCache(url:string){
 return typeof window!=='undefined'&&!url.includes('demo=1')&&document.cookie.split(';').some(x=>x.trim()==='signai-app-mode=online');
}

function keyFor(url:string){return prefix+url;}

export function readCachedData<T>(url:string):T|undefined{
 if(!canUseCache(url))return undefined;
 try{const value=localStorage.getItem(keyFor(url));return value?JSON.parse(value) as T:undefined}catch{return undefined}
}

export function writeCachedData(url:string,value:unknown){
 if(!canUseCache(url))return;
 try{localStorage.setItem(keyFor(url),JSON.stringify(value))}catch{}
}
