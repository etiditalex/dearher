const fs = require("node:fs");
const es = require(process.env.ESBUILD_PATH || "esbuild");
const React = require("react");
const render = require("react-dom/server").renderToStaticMarkup;
const founder = require("../app/founder.json");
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
  global.ReminderPreview = component("Reminders.jsx",s=>s);
  global.BackupPreview=component("Backup.jsx",s=>s.replace('import {sync} from "./actions.mjs";',""));
  global.ReaderPreview=component("Reader.jsx",s=>s);
  global.HabitPreview=component("Wellbeing.jsx",s=>s);
  global.SignOutPreview=component("SignOut.jsx",s=>s);
  const Help=component("Help.jsx",s=>s.replace('import {help} from "./actions.mjs";',""));
  const Print=component("Print.jsx",s=>s.replace(/import (\w+) from ".\/print\d.jpeg";/g,"const $1={src:'/placeholder'};"));
  const Planner = component("Planner.jsx", (s) =>
    s
      .replace('import Backup from "./Backup.jsx";','const Backup=global.BackupPreview;')
      .replace('import Wellbeing from "./Wellbeing.jsx";','const Wellbeing=global.HabitPreview;')
      .replace('import Reader from "./Reader.jsx";','const Reader=global.ReaderPreview;')
      .replace('import Reminders from "./Reminders.jsx";', "const Reminders = global.ReminderPreview;")
      .replace('import Assistant from "./Assistant.jsx";', "const Assistant=()=>null;")
      .replace('import { isPhoneWrite, MobileWriteSheet } from "./MobileWrite.jsx";', "const isPhoneWrite=()=>false; const MobileWriteSheet=()=>null;")
      .replace('import SignOut from "./SignOut.jsx";', "const SignOut=global.SignOutPreview;")
      .replace("const [textMode, mode] = useState(false)", "const [textMode, mode] = useState(!!global.readEdition)")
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
  const Deck=component("cards/Deck.jsx",s=>s
      .replace('import { saveCardEntry } from "../actions.mjs";', "const saveCardEntry=async()=>{};")
      .replace('import Assistant from "../Assistant.jsx";', "const Assistant=()=>null;")
      .replace('import { isPhoneWrite, MobileWriteSheet } from "../MobileWrite.jsx";', "const isPhoneWrite=()=>false; const MobileWriteSheet=()=>null;")
      .replace('import SignOut from "../SignOut.jsx";', "const SignOut=global.SignOutPreview;"))
  for(const [name,reader,premium,month] of [["guest",null,false,1],["locked","test",false,2],["member","test",true,12]]){
    const i=(month-1)*2, copy=require("../app/cards/text.json").slice(i,i+2)
    views["cards-"+name]=render(React.createElement(Deck,{month,reader,premium,title:copy[0][2],copy,images:name==="locked"?[]:require("../app/cards/images.json").slice(i,i+2)}))
  }
  const Cards=component("cards/page.jsx",s=>"const images=require('./images.json'),text=require('./text.json'),Deck=global.CardReader,latest=async()=>({rev:0,data:null});"+s.slice(s.indexOf("export default")).replace(/const member = .*?;/,"const member={id:'test',plan:'premium'};"))
  global.CardReader=Deck
  for(let month=1;month<=12;month++){
    const {props}=await Cards({searchParams:{month}})
    const i=2*(month-1),assert=require("node:assert/strict")
    assert.deepEqual(props.images,require("../app/cards/images.json").slice(i,i+2))
    assert.deepEqual(props.copy,require("../app/cards/text.json").slice(i,i+2))
    assert.equal(props.copy[0][1].split(" ")[0],props.copy[1][0].split(" ")[0])
  }
  delete global.CardReader
  views.landing = render(React.createElement(Landing,{help:React.createElement(Help),printEdition:React.createElement(Print)}))
  for (let i = 0; i < 69; i++) {
    global.previewHash = "#" + i + "/0";
    const html = render(
      React.createElement(Planner, {
        member: { id: "test", plan: "premium" },
        book, founder,
      }),
    );
    if (!html.includes('class="founderPage"') || !html.includes(founder.pages[i]))
      throw Error("route " + i);
    views[i] = html;
    global.readEdition=true;
    const page=render(React.createElement(Planner,{member:{id:"test",plan:"premium"},book,founder}));
    if(
      !page.includes("<h1>") ||
      (i && !page.includes(book[i][0].replaceAll("&", "&amp;")))
    ) throw Error("Missing reading "+i);
    views["reading"+i]=page;
    global.readEdition=false;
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
 doc.open();doc.write('<!doctype html><style>'+${JSON.stringify(fs.readFileSync("app/style.css", "utf8")+fs.readFileSync("app/enhance.css","utf8")+fs.readFileSync("app/responsive.css","utf8")+fs.readFileSync("app/access.css","utf8")+fs.readFileSync("app/landing.css","utf8")+fs.readFileSync("app/cards/cards.css","utf8"))}+'</style><body>');doc.close();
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
