var t=new Map,n=()=>t.clear(),o=(e,s)=>{let[a,c]=React.useState(()=>t.has(e)?t.get(e):s);return React.useEffect(()=>{t.set(e,a)},[a]),[a,c]};export{n as a,o as b};
