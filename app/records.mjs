export function valid(data) {
  if(!data || typeof data!=="object" || Array.isArray(data)||Object.keys(data).length>3500)return false;
  return Object.entries(data).every(([k,v])=>{
    if(/^\d{1,2}-\d{1,2}done$/.test(k))return typeof v==="boolean";
    if(typeof v!=="string")return false;
    if(/^(art|photo|cardArt)\d{1,2}$/.test(k))return v===""||/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(v);
    return /^(\d{1,2}(-\d{1,2}|date\d{1,2})|card\d{1,2}|mark\d{1,2}|highlight\d{1,2}-\d{1,3}|lastRead|mood\d{4}|habit\d{4}|habitName|futureDate)$/.test(k);
  });
}
