type Size='131'|'500';
/** Original schematic art, inlined. The two cards do not fetch photos or models. */
export function islandsIllustration(size:Size){
 const near=size==='131',p='sh-'+size,
  coast=near?'M34 145l11-18 27-12 13-22 25 5 11-15 36 5 17 15-8 11 13 12-25 21-33 4-32 12-19-8-23 5zM213 84l18-14 36-1 14-19 29-2 11-19 21 7 13 23 26 16-4 14-24 13-19 18-38-9-25 5-32-13-24 2z':
   'M25 156l12-20 22-4 16-17 22-3 17-17 14 18 20 3-10 16 1 12-23 13-39 12-17-8-25 4zM333 66l13-12 20-2 16-16 21 2 11-13 16 10 17 9-7 16-22 8-14 16-30 6-18-9-20 2z',
  ridge=near?'M75 141l21-21 19-3 12-13 20 1 8 5-28 14-8 13zM246 93l33-5 11-20 26-3 8-19 13 11 13 13-19 15-28 17z':
   'M55 149l15-17 22-6 17-14 8 8-8 14-23 17zM352 68l19-8 16-12 14 3 15-14 12 11-14 12-18 8-14 10z',
  route=near?'M112 135C160 170 190 150 218 111c29-43 73-52 112-35':'M91 142C190 168 289 66 394 59';
 return '<svg aria-hidden="true" focusable="false" viewBox="0 0 460 200" preserveAspectRatio="xMidYMid slice">'
  +'<defs><linearGradient id="'+p+'g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="'+(near?'#345d66':'#3c526d')+'"/><stop offset="1" stop-color="'+(near?'#183e46':'#132d45')+'"/></linearGradient>'
  +'<pattern id="'+p+'grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0v32" fill="none" stroke="#aecac7" stroke-width=".6" opacity=".3"/></pattern></defs>'
  +'<path d="M0 0h460v200H0z" fill="url(#'+p+'g)"/><path d="M0 0h460v200H0z" fill="url(#'+p+'grid)"/>'
  +'<path d="M-20 165q111-104 217-68T480 45M-20 178q111-104 217-68T480 58M-20 189q111-104 217-68T480 71M-20 151q111-104 217-68T480 31" fill="none" stroke="#a0d1c4" opacity=".21"/>'
  +'<path d="'+coast+'" fill="#385c50" stroke="#a7c7a4" stroke-width="2.5" stroke-linejoin="round"/><path d="'+ridge+'" fill="'+(near?'#729274':'#708c7b')+'" opacity=".94"/>'
  +'<path d="'+route+'" fill="none" stroke="'+(near?'#f0d396':'#e7bd96')+'" stroke-width="2.5" stroke-dasharray="3 8" stroke-linecap="round"/>'
  +(near?'<circle cx="112" cy="135" r="5" fill="#ffe8ac"/><circle cx="330" cy="76" r="5" fill="#ffe8ac"/>':'<circle cx="91" cy="142" r="5" fill="#ffe8ac"/><circle cx="394" cy="59" r="5" fill="#ffe8ac"/>')
  +'<path d="M207 124l14-4-5-7 4-2 9 7 10-3 3 3-12 8-1 9-4 2-4-10-13 2z" fill="#fff0c3"/>'
  +'<path d="M409 147h31v31h-31zM424.5 151v22M414 162h21" fill="none" stroke="#c9e2d1" stroke-width="1" opacity=".62"/>'
  +'</svg>';
}
