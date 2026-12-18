const fs = require("node:fs");
const es = require(process.env.ESBUILD_PATH || "esbuild");
const React = require("react");
const render = require("react-dom/server").renderToStaticMarkup;
const book = require("../app/book.json");
function component(file, edit) {
  const source = edit(fs.readFileSync("app/" + file, "utf8"));
  const js = es.transformSync(source, {
    loader: "jsx",
    jsx: "automatic",
    format: "cjs",
  }).code;
  const mod = {};
  new Function("require", "module", js)(
    require("module").createRequire(process.cwd() + "/app/" + file),
    mod,
  );
  return mod.exports.default;
}
async function run() {
  const Planner = component("Planner.jsx", (s) =>
    s
      .replace("useState([0, 0])", "useState(route(global.previewHash))")
      .replace("useState({})", 'useState({"1-0":"AlexandriaLongAccountName"})'),
  );
  const Landing = component("Landing.jsx",s=>s.replace('import "./landing.css";',''))
  const Gate = component("page.jsx", (s) =>
    s
      .slice(s.indexOf("export default"))
      .replaceAll("mailEnabled()", "true")
      .replace(/const member = .*?;/, "const member=null;"),
  );
  const views = {reset:render(await Gate({searchParams:{reset:1}}))};
  views.landing = render(React.createElement(Landing))
  for (let i = 0; i < 69; i++) {
    global.previewHash = "#" + i + "/0";
    const html = render(
      React.createElement(Planner, {
        member: { id: "test", plan: "premium" },
        book,
      }),
    );
    if (
      !html.includes("<h1>") ||
      (i && !html.includes(book[i][0].replaceAll("&", "&amp;")))
    )
      throw Error("route " + i);
    views[i] = html;
  }
  for (let login of [false, true])
    views[login ? "login" : "signup"] = render(
      await Gate({ searchParams: { login, signup: !login } }),
    );
  for (let plan of ["free", "pending", "premium"])
    views[plan] = render(
      React.createElement(Planner, {
        member: { id: "test", email: "a".repeat(60) + "@example.com", plan },
        book,
        showPlans: true,
      }),
    );
  const html = `<!doctype html><title>Dear Her viewport checks</title><pre id="out">Testing</pre><iframe style="border:0"></iframe><script>
 const views=${JSON.stringify(views).replaceAll("</script", "<\\/script")};
 const frame=document.querySelector('iframe'),doc=frame.contentDocument;
 doc.open();doc.write('<!doctype html><style>'+${JSON.stringify(fs.readFileSync("app/style.css", "utf8")+fs.readFileSync("app/access.css","utf8")+fs.readFileSync("app/landing.css","utf8"))}+'</style><body>');doc.close();
 const errors=[];let count=0;
 for(const [w,h] of [[320,568],[360,800],[375,667],[375,812],[393,852],[412,915],[568,320],[844,390],[915,412],[390,844],[430,932],[667,375],[768,1024],[820,1180],[1024,768],[1051,800],[1280,720],[1440,900],[1920,1080]]){
 frame.width=w;frame.height=h;
 for(const [id,html] of Object.entries(views)){
 doc.body.innerHTML=html;
 const root=doc.documentElement;
 if(root.scrollWidth>root.clientWidth+1)errors.push([w,id,root.scrollWidth-root.clientWidth]);
 if(id==="landing"){
   for(const element of doc.querySelectorAll(".welcome a,.welcome summary,.themes > div,.prompts p,.welcome h1,.welcome h2")){
     const rect=element.getBoundingClientRect();
     if(rect.left < -1 || rect.right>root.clientWidth+1 || element.scrollWidth>element.clientWidth+2)
       errors.push([w,id,"overflow",element.textContent]);
     if(w<=900 && element.matches("a,summary") && (rect.height<48 || rect.width<48))
       errors.push([w,id,"touch target",element.textContent]);
   }
   if(!doc.querySelector('.topline a[href="/?login=1"]')||!doc.querySelector('.introRow a[href="/?signup=1"]'))
     errors.push([w,id,"missing access link"]);
 }
 count++;
 }}
 document.querySelector('#out').textContent=JSON.stringify({count,errors});frame.remove();document.currentScript.remove()
 </script>`;
  fs.writeFileSync(
    ".next/viewport-check.html",
    html.replaceAll('/landing/','../public/landing/').replaceAll('="/image', '="../public/image'),
  );
  console.log(Object.keys(views).length, "views rendered");
}
run();
