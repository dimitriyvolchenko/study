/* Sudak on the iPhone 5 stand. Coordinates are in native LCD pixels.
   The same draw pass feeds the preview and the offline PDF writer. */
(() => {
  'use strict';
  const W = 1136, H = 640;
  const defaults = Object.freeze({angle:'right', x:0, y:0, size:100});
  const font = (px, weight=500) => weight+' '+px+'px -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif';

  // Perspective-corrected edges in the reference photograph. The bottom of
  // the aperture extends below the active LCD. The rim is about 105 px wide.
  function geometry({size, x, y}) {
    const scale = size / 100;
    const cx = 585 + x, cy = 482 + y;
    const box = (half, rise, pad) => ({
      l: Math.round(cx - half * scale) + pad, r: Math.round(cx + half * scale) - pad,
      t: Math.round(cy - rise * scale) + pad, b: H
    });
    const rim = box(341, 264, 0), hole = box(227, 157, 0);
    const key = box(227, 157, 32);
    key.b = Math.min(H - 34, Math.round(cy + 126 * scale));
    const left = {l:22, r:rim.l-25, t:rim.t-4, b:H-78};
    const right = {l:rim.r+25, r:W-22, t:left.t, b:left.b};
    return {rim, hole, key, left, right, top:{l:22,r:W-22,t:17,b:rim.t-25}};
  }
  // Keep whole words together. A single unusually long token can be
  // condensed slightly, then broken by grapheme if it still cannot fit.
  const segments = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined,{granularity:'grapheme'}) : null;
  function nextLine(ctx, text, width, split) {
    let n = 0;
    for (const part of text.matchAll(/\S+/gu)) {
      const end = part.index + part[0].length;
      const measured = ctx.measureText(text.slice(0,end)).width;
      if (measured > width) {
        if (n && split && (measured <= width*1.045 ||
            (part[0].length===1 && measured <= width*1.19))) return text.slice(0,end);
        if (n) break;
        if (ctx.measureText(part[0]).width <= width*(split ? 1.72 : 1.12)) return part[0];
        if (!split) return '';
        const units = segments ? Array.from(segments.segment(part[0]),s=>s.segment) : Array.from(part[0]);
        let line = '';
        for (const u of units) {
          if (line && ctx.measureText(line+u+'‐').width > width) break;
          line += u;
        }
        return line;
      }
      n = end;
    }
    return text.slice(0,n);
  }
  function largest(max, layout) {
    let best, min = 1;
    while (min <= max) {
      const size = (min + max) >> 1;
      const result = layout(size);
      if (result) { best = result; min = size + 1; }
      else max = size - 1;
    }
    if (!best) throw new Error('This card cannot fit on one page.');
    return best;
  }
  const clean = s => s.replace(/\s+/gu,' ').trim();
  function title(ctx, term, box) {
    const width = box.r-box.l;
    const rows = largest(94, size => {
      const step = Math.ceil(size*1.17);
      const out = [];
      ctx.font = font(size,700);
      let rest = clean(term);
      while (rest) {
        if ((out.length+1)*step > box.b-box.t) return null;
        const text = nextLine(ctx,rest,width,size<=26);
        if (!text) return null;
        out.push({text,step,size});
        rest = rest.slice(text.length).trimStart();
      }
      return out;
    });
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    rows.forEach(({text,step,size},i) => {
      ctx.font = font(size,700);
      ctx.fillText(text,(box.l+box.r)/2,(box.t+box.b)/2+(i-(rows.length-1)/2)*step,width);
    });
  }

  // Read across the unobstructed strip, then down the left and right sides.
  // Fit every paragraph. Nothing is ellipsized or continued on a second page.
  function explanation(ctx, details, g) {
    const parts = details.map(clean).filter(Boolean);
    if (!parts.length) return;
    const lead = parts.length>1 && parts[0].length<=64;
    function fill(box, state, size, height) {
      const rows = [];
      if (box!==g.top) size=Math.min(size,27);
      let used = 0, {i,rest} = state;
      while (rest) {
        const bold = lead && !i;
        const px = bold ? Math.min(45,Math.round(size*1.25)) : size;
        const step = Math.ceil(px*1.19);
        const gap = used && rest===parts[i] ? Math.round(size*.24) : 0;
        if (used+step+gap>height) break;
        ctx.font = font(px,bold?700:500);
        const width = box.r-box.l;
        const text = nextLine(ctx,rest,width,true);
        const cut = text.length<rest.length && rest[text.length]!==' ';
        const ink = cut ? text+'‐' : text;
        const fit = Math.min(px,Math.floor(width*1.15*px/ctx.measureText(ink).width));
        used += gap;
        rows.push({text:ink,bold,px:fit,y:used+step/2,cut,paragraph:i});
        used += step;
        rest = rest.slice(text.length).trimStart();
        if (!rest) rest = parts[++i] || '';
      }
      return {box,rows,used,i,rest};
    }
    const start = {i:0,rest:parts[0]};
    function columns(size, preferWhole) {
      let top = fill(g.top,start,size,g.top.b-g.top.t);
      const space = g.left.b-g.left.t;
      // Prefer a paragraph boundary to a mid-sentence jump into a side column.
      if (parts.length>1) {
        if (preferWhole && top.i<parts.length-1) return null;
        const beforeLast = top.rows.findIndex(row=>row.paragraph===parts.length-1);
        if (beforeLast>0) {
          const first = fill(g.top,start,size,Math.floor(top.rows[beforeLast].y));
          const a = fill(g.left,first,size,space);
          if (!fill(g.right,a,size,space).rest) top=first;
        }
      }
      let left = fill(g.left,top,size,space);
      let right = fill(g.right,left,size,space);
      if (right.rest) return null;
      // Balance the two continuations while retaining the original word order.
      while (left.rows.length>1 && left.used>right.used) {
        const a = fill(g.left,top,size,left.used-1);
        const b = fill(g.right,a,size,space);
        if (b.rest || a.rows.at(-1)?.cut || Math.abs(a.used-b.used)>left.used-right.used) break;
        left=a; right=b;
      }
      return [top,left,right];
    }
    let layout=largest(36,size=>columns(size,false));
    // Keep a person's full name and thesis together above the rim if a
    // slightly smaller type size leaves only their works in the side columns.
    if (parts.length>1 && layout[0].i<parts.length-1) {
      for (let size=35;size>=27;size--) {
        const whole=columns(size,true);
        if (whole) { layout=whole; break; }
      }
    }
    for (const {box,rows,used} of layout) {
      const top = box===g.top;
      const y = box.t + (top ? (box.b-box.t-used)/2 : 0);
      for (const row of rows) {
        const solo = top && rows.length===1;
        ctx.textAlign = solo ? 'center' : 'left';
        ctx.font = font(row.px,row.bold?700:500);
        ctx.fillStyle = row.bold || solo ? '#fff' : '#e1e1e1';
        ctx.fillText(row.text,solo ? W/2 : box.l,y+row.y,box.r-box.l);
      }
    }
  }
  // Upright phone: keep the bottom clear of the stand and read straight
  // down the screen. The landscape aperture and its side columns do not fit.
  function portrait(ctx,card,index,total) {
    const width=ctx.canvas.width, inset=40, lineWidth=width-2*inset;
    const start=136, space=792, gap=68;
    const details=card.details.map(clean).filter(Boolean);
    function paragraph(text,size,bold,limit) {
      const step=Math.ceil(size*(bold?1.18:1.28)), lines=[];
      ctx.font=font(size,bold?700:500);
      while (text) {
        if ((lines.length+1)*step>limit) return null;
        const line=nextLine(ctx,text,lineWidth,size<=28);
        if (!line) return null;
        const cut=line.length<text.length && text[line.length]!==' ';
        lines.push(cut?line+'‐':line);
        text=text.slice(line.length).trimStart();
      }
      return {lines,step,height:lines.length*step,size,bold};
    }
    const heading=largest(96,px=>paragraph(clean(card.term),px,true,details.length?280:space));
    const body=largest(50,px=>{
      const paragraphs=[], between=Math.round(px*.52);
      let height=0;
      for (const part of details) {
        const first=!paragraphs.length;
        const bold=first && details.length>1 && part.length<=64;
        if (!first) height+=between;
        const p=paragraph(part,bold?Math.round(px*1.16):px,bold,space-heading.height-gap-height);
        if (!p) return null;
        paragraphs.push({...p,offset:height});
        height+=p.height;
      }
      return {paragraphs,height};
    });
    const y=start+(space-heading.height-(details.length?gap+body.height:0))/2;
    function render(p,top,center) {
      ctx.font=font(p.size,p.bold?700:500);
      ctx.fillStyle=p.bold?'#fff':'#e1e1e1';
      ctx.textAlign=center?'center':'left';
      p.lines.forEach((line,i)=>ctx.fillText(line,center?width/2:inset,top+(i+.5)*p.step,lineWidth));
    }
    render(heading,y,true);
    if (details.length) {
      ctx.fillStyle='#757575';
      ctx.fillRect(width/2-44,Math.round(y+heading.height+gap/2),88,3);
      for (const p of body.paragraphs) {
        render(p,y+heading.height+gap+p.offset,p.lines.length<=3);
      }
    }
    ctx.font=font(26,600);
    ctx.fillStyle='#aaa';
    ctx.textAlign='left';
    ctx.fillText(card.code,inset,64,width/2);
    ctx.textAlign='right';
    ctx.fillText((index+1)+' / '+total,width-inset,64,width/3);
  }
  function draw(canvas,card,index,total,config,guide=false) {
    const upright=config.angle==='portrait';
    const width=upright?H:W, height=upright?W:H;
    if (canvas.width!==width) canvas.width=width;
    if (canvas.height!==height) canvas.height=height;
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.fillStyle='#000';
    ctx.fillRect(0,0,width,height);
    ctx.textBaseline='middle';
    if (upright) {
      portrait(ctx,card,index,total);
      return ctx;
    }
    const g=geometry(config);
    title(ctx,card.term,g.key);
    explanation(ctx,card.details,g);
    ctx.fillStyle='#aaa';
    ctx.font=font(22,600);
    ctx.textAlign='left';
    ctx.fillText(card.code,g.left.l,H-39,g.left.r-g.left.l);
    ctx.textAlign='right';
    ctx.fillText((index+1)+' / '+total,g.right.r,H-39,g.right.r-g.right.l);
    // Only the preview illustrates the physical stand. Never print its outline.
    if (guide) {
      ctx.beginPath();
      for (const b of [g.rim,g.hole]) {
        ctx.moveTo(b.l,H+4);
        ctx.arcTo(b.l,b.t,b.r,b.t,25);
        ctx.arcTo(b.r,b.t,b.r,H,25);
        ctx.lineTo(b.r,H+4);
        ctx.closePath();
      }
      ctx.fillStyle='#292929';ctx.fill('evenodd');
      ctx.lineWidth=3;ctx.strokeStyle='#797979';ctx.stroke();
    }
    return ctx;
  }

  // PDF 1.4, one lossless greyscale image per page. Baking the glyphs into
  // the image preserves Bashkir and IPA even on older viewers without fonts.
  async function pixels(ctx) {
    const {width,height}=ctx.canvas;
    const rgba=ctx.getImageData(0,0,width,height).data;
    const grey=new Uint8Array(width*height);
    for (let i=0;i<grey.length;i++) grey[i]=rgba[i*4+1];
    if (typeof CompressionStream==='function') {
      // Offline WebKit may try to load a Blob stream via the network process.
      // Keep the input bytes in the current page, with a codec-free fallback.
      try {
        const input=new ReadableStream({start(c){c.enqueue(grey);c.close();}});
        const stream=input.pipeThrough(new CompressionStream('deflate'));
        return {data:new Uint8Array(await new Response(stream).arrayBuffer()),filter:'/FlateDecode'};
      } catch (_) {}
    }
    // Older Safari: PDF RunLengthDecode supports runs and literals up to 128 bytes.
    const out=new Uint8Array(grey.length*2+1);
    let pos=0, used=0;
    const repeated=i=>grey[i]===grey[i+1] && grey[i]===grey[i+2];
    while (pos<grey.length) {
      const start=pos++;
      if (repeated(start)) {
        while (pos-start<128 && grey[pos]===grey[start]) pos++;
        out[used++]=257-(pos-start);
        out[used++]=grey[start];
      } else {
        while (pos<grey.length && pos-start<128 && !repeated(pos)) pos++;
        out[used++]=pos-start-1;
        out.set(grey.subarray(start,pos),used);
        used+=pos-start;
      }
    }
    out[used++]=128;
    return {data:out.slice(0,used),filter:'/RunLengthDecode'};
  }
  async function build(cards,config,progress) {
    if (!cards.length) throw new Error('No cards selected');
    // Home on the right means the handset itself turns counterclockwise.
    // Turn the contents clockwise inside a portrait page for rotation lock.
    const transform={
      right:'0 -568 320 0 0 568',left:'0 568 -320 0 320 0',
      auto:'568 0 0 320 0 0',portrait:'320 0 0 568 0 0'
    }[config.angle];
    const page=config.angle==='auto'?'568 320':'320 568';
    const chunks=[], offsets=[0], encoder=new TextEncoder();
    let len=0;
    const write=value=>{
      const bytes=typeof value==='string'?encoder.encode(value):value;
      len+=bytes.byteLength;
      chunks.push(bytes);
    };
    const begin=id=>{offsets[id]=len;write(id+' 0 obj\n');};
    write('%PDF-1.4\n%âãÏÓ\n');
    begin(1);
    write('<< /Type /Catalog /Pages 2 0 R /PageLayout /SinglePage /OpenAction [3 0 R /Fit] >>\nendobj\n');
    begin(2);
    write('<< /Type /Pages /Count '+cards.length+' /Kids ['+cards.map((_,i)=>(i*3+3)+' 0 R').join(' ')+'] >>\nendobj\n');
    const canvas=document.createElement('canvas');
    try {
      for (let i=0;i<cards.length;i++) {
        if (progress(i)===false) return null;
        const id=3+i*3;
        const ctx=draw(canvas,cards[i],i,cards.length,config);
        const {data,filter}=await pixels(ctx);
        begin(id);
        write('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+page+'] /Resources << /XObject << /Card '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R >>\nendobj\n');
        const op='q\n'+transform+' cm\n/Card Do\nQ\n';
        begin(id+1);
        write('<< /Length '+op.length+' >>\nstream\n'+op+'endstream\nendobj\n');
        begin(id+2);
        write('<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter '+filter+' /Length '+data.length+' >>\nstream\n');
        write(data);write('\nendstream\nendobj\n');
        if (i%3===0) await new Promise(resolve=>setTimeout(resolve,0));
      }
    } finally {canvas.width=canvas.height=1;}
    const xref=len;
    write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
    for (const offset of offsets.slice(1)) write(String(offset).padStart(10,'0')+' 00000 n \n');
    write('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
    return new Blob(chunks,{type:'application/pdf'});
  }
  window.SudakPDF=Object.freeze({defaults,draw,build});
})();
