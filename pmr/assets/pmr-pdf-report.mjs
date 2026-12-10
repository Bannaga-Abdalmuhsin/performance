import {openPerformancePdfExport} from '../../dist/pdf-report.mjs?v=20261210sharedpdf';

const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'})[c]);
const clean=node=>(node?.textContent??'').replace(/\s+/g,' ').trim();
const visible=node=>!node.closest('[hidden]');
const text=(s,x,y,size=14)=>'<text x="'+x+'" y="'+y+'" font-family="Arial,sans-serif" font-size="'+size+'" fill="#36144f">'+esc(s)+'</text>';
const svg=(w,h,body)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="white"/>'+body+'</svg>';
const wrap=(s,n)=>{
  const out=[];let line='';
  for(const word of s.split(/\s+/)){
    for(let i=0;i<word.length;i+=n){
      const part=word.slice(i,i+n);
      if(line&&line.length+1+part.length>n){out.push(line);line='';}
      line+=(line?' ':'')+part;
    }
  }
  return [...out,line];
};
const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+esc(fill)+'"/>';
function splitRows(rows,header='',headerHeight=0) {
  const parts=[];let y=headerHeight,body=header;
  for(const row of rows){
    if(y>headerHeight&&y+row.height>680){parts.push(svg(1450,y,body));body=header;y=headerHeight;}
    body+=row.draw(y);y+=row.height;
    body+=rect(0,y-1,1450,1,'#ece4f0');
  }
  if(rows.length)parts.push(svg(1450,y,body));
  return parts;
}
function chartParts(list){
  const rows=[...list.querySelectorAll('.crow')].filter(visible).map(row=>{
    const names=wrap(clean(row.querySelector('.cl')),34);
    const bars=[...row.querySelectorAll('.bar')];
    const bands=(bars.length?bars:[row]).map(band=>({
      value:clean(band.querySelector('.val,.vals')),
      segments:[...band.querySelectorAll('.track i')].map(seg=>({
        size:Math.min(100,Math.max(0,parseFloat(seg.style.width)||0)),
        color:seg.style.backgroundColor||'#4f008c'
      }))
    }));
    return {height:Math.max(names.length*17,bands.length*23)+12,draw:y=>{
      let out=names.map((name,i)=>text(name,7,y+19+i*17)).join('');
      bands.forEach((band,i)=>{
        const top=y+7+i*23;let x=280;
        out+=rect(x,top,740,12,'#f0e8f7');
        for(const seg of band.segments){const w=Math.min(1020-x,seg.size*7.4);if(w>0){out+=rect(x,top,w,12,seg.color);x+=w;}}
        out+=text(band.value,1031,top+11,12);
      });
      return out;
    }};
  });
  return splitRows(rows);
}
function tableParts(table){
  const cols=[...table.querySelectorAll('thead th')].map((node,i)=>({node,i})).filter(c=>!c.node.classList.contains('act'));
  if(!cols.length)return [];
  const weights=cols.map(c=>/finding|test|action|request|evidence/i.test(clean(c.node))?2:1);
  const total=weights.reduce((a,b)=>a+b,0);
  const widths=weights.map(w=>w*1450/total);
  const offsets=widths.map((_,i)=>widths.slice(0,i).reduce((a,b)=>a+b,0));
  const model=values=>{
    const cells=values.map((s,i)=>wrap(s,Math.max(7,Math.floor((widths[i]-12)/6))));
    return {height:Math.max(...cells.map(lines=>lines.length))*15+10,
      draw:y=>cells.map((lines,i)=>lines.map((line,j)=>text(line,offsets[i]+6,y+16+j*15,12)).join('')).join('')};
  };
  const header=model(cols.map(c=>clean(c.node).replace(/\s*[▲▼↕]$/,'')));
  const rows=[...table.querySelectorAll('tbody tr')].filter(visible).map(row=>model(cols.map(c=>clean(row.cells[c.i]))));
  return splitRows(rows,rect(0,0,1450,header.height,'#f0e8f7')+header.draw(0),header.height);
}
export function openPmrPdf({view,title,period,filters}){
  const cards=[...view.querySelectorAll('.kpi,.measure')].filter(visible).map((node,i)=>({
    id:'pmr-card-'+i,label:clean(node.querySelector('.k')),value:clean(node.querySelector('.v')),featured:node.classList.contains('accent')
  })).filter(c=>c.label&&c.value);
  const charts=[];
  const add=(title,parts,kind='pmr')=>{
    if(parts.length)charts.push({id:'pmr-visual-'+charts.length,title:title||'Results',kind,svg:parts[0],pmrParts:parts});
  };
  for(const list of view.querySelectorAll('.clist')){
    if(!visible(list))continue;
    const prev=list.previousElementSibling;
    add(clean(prev?.matches('h3')?prev:list.closest('.card')?.querySelector('h2')),chartParts(list));
  }
  for(const diagram of view.querySelectorAll('.eq-grid svg[viewBox="0 0 400 400"]')){
    if(!visible(diagram))continue;
    const clone=diagram.cloneNode(true);clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
    add('Equipment dimensions',[clone.outerHTML]);
  }
  for(const table of view.querySelectorAll('table')){
    if(visible(table))add(clean(table.closest('.card')?.querySelector('h2')),tableParts(table),'table');
  }
  const items=[...cards.map(card=>({id:card.id,label:card.label,type:'card',card})),
    ...charts.map(chart=>({id:chart.id,label:chart.title,type:'chart',chart}))];
  if(!items.length)throw new Error('There are no loaded report items to export.');
  const filename='stc-COW-PMR-'+[title,period].join('-').replace(/[^a-zA-Z0-9]+/g,'-')+'.pdf';
  return openPerformancePdfExport({title,period,filename,generatedAt:new Date(),selectedFilters:filters,
    report:{definition:{impact:'PMR',comparisonUnavailable:true},now:{range:{label:period,note:'PMR reporting period'}}},
    items,sections:charts.map(chart=>({layout:'one',charts:[chart]}))
  },{assetBase:new URL('../../dist/',import.meta.url)});
}
