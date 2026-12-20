import{r as d,j as e}from"./vendor-react-Bl_RVrR6.js";import{c as w}from"./index-B4BRTZHe.js";import{a7 as N,c as x,ae as c,x as g}from"./vendor-icons-BmTmD_Ju.js";const S=()=>{const[s,b]=d.useState(null),[f,u]=d.useState(!0),[n,m]=d.useState("api"),[l,h]=d.useState(null);d.useEffect(()=>{j()},[]);const j=async()=>{try{u(!0);const i=await w.get("/api/platform/docs");b(i)}catch(i){console.error(i)}finally{u(!1)}},o=(i,v)=>{navigator.clipboard.writeText(i),h(v),setTimeout(()=>h(null),2e3)},a=(s==null?void 0:s.base_url)||window.location.origin,p=(s==null?void 0:s.sample_api_key)||"qfn_live_demo123456789",t=(s==null?void 0:s.sample_funnel_slug)||"instant-quote-quiz",r=(s==null?void 0:s.sample_funnel_id)||1;return f?e.jsxs("div",{className:"space-y-6 max-w-7xl mx-auto",children:[e.jsx("div",{className:"h-10 w-64 rounded-xl skeleton-shimmer"}),e.jsx("div",{className:"h-96 rounded-2xl skeleton-shimmer"})]}):e.jsxs("div",{className:"space-y-6 max-w-7xl mx-auto",children:[e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center justify-between gap-4",children:[e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx("span",{className:"p-1.5 rounded-lg bg-[#ede9fe] text-[#5b21b6]",children:e.jsx(N,{className:"w-5 h-5"})}),e.jsx("h1",{className:"text-xl sm:text-2xl font-bold text-[#131416]",children:"Developer & Integration Hub"})]}),e.jsx("p",{className:"text-xs text-[#5d5f60] mt-1",children:"Documentation, REST endpoints, outbound webhook payloads, and universal website embedding codes."})]}),e.jsx("div",{className:"flex items-center gap-2",children:e.jsx("span",{className:"px-3 py-1 rounded-full bg-white border border-[#e2e5e9] text-xs font-semibold text-[#131416]",children:"API Engine: v1 Active"})})]}),e.jsxs("div",{className:"border-b border-[#e2e5e9] flex gap-2 sm:gap-6 text-xs font-semibold overflow-x-auto",children:[e.jsx("button",{type:"button",onClick:()=>m("api"),className:`pb-3 border-b-2 transition whitespace-nowrap ${n==="api"?"border-[#1d5fd6] text-[#1d5fd6] font-bold":"border-transparent text-[#5d5f60] hover:text-[#131416]"}`,children:"1. REST API"}),e.jsx("button",{type:"button",onClick:()=>m("webhooks"),className:`pb-3 border-b-2 transition whitespace-nowrap ${n==="webhooks"?"border-[#1d5fd6] text-[#1d5fd6] font-bold":"border-transparent text-[#5d5f60] hover:text-[#131416]"}`,children:"2. Webhooks & Automation"}),e.jsx("button",{type:"button",onClick:()=>m("embed"),className:`pb-3 border-b-2 transition whitespace-nowrap ${n==="embed"?"border-[#1d5fd6] text-[#1d5fd6] font-bold":"border-transparent text-[#5d5f60] hover:text-[#131416]"}`,children:"3. Universal Website Embedding"})]}),n==="api"&&e.jsxs("div",{className:"space-y-6",children:[e.jsxs("div",{className:"bg-white border border-[#e2e5e9] rounded-2xl p-6 shadow-xs space-y-4",children:[e.jsxs("div",{className:"flex items-center justify-between",children:[e.jsxs("div",{children:[e.jsx("h2",{className:"text-sm font-bold text-[#131416]",children:"API Authentication"}),e.jsx("p",{className:"text-xs text-[#5d5f60]",children:"Include your workspace API key in request headers."})]}),e.jsxs("span",{className:"px-2.5 py-1 rounded-md bg-[#f4f6f8] text-[#131416] text-[11px] font-mono",children:["X-API-Key: ",p]})]}),e.jsxs("div",{className:"p-4 rounded-xl bg-[#1e293b] text-slate-100 text-xs font-mono relative",children:[e.jsx("button",{onClick:()=>o(`curl -X GET "${a}/api/v1/funnels" \\
  -H "X-API-Key: ${p}"`,"auth-curl"),className:"absolute top-3 right-3 p-1 rounded-md bg-slate-700/60 hover:bg-slate-700 text-slate-300",title:"Copy Curl",children:l==="auth-curl"?e.jsx(x,{className:"w-3.5 h-3.5 text-emerald-400"}):e.jsx(c,{className:"w-3.5 h-3.5"})}),e.jsx("pre",{className:"overflow-x-auto",children:`curl -X GET "${a}/api/v1/funnels" \\
  -H "X-API-Key: ${p}"`})]})]}),e.jsxs("div",{className:"bg-white border border-[#e2e5e9] rounded-2xl p-6 shadow-xs space-y-4",children:[e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx("span",{className:"px-2 py-0.5 rounded text-[11px] font-bold bg-[#dcfae5] text-[#2f7a45]",children:"GET"}),e.jsx("span",{className:"text-xs font-mono font-bold text-[#131416]",children:"/api/v1/funnels"})]}),e.jsx("p",{className:"text-xs text-[#5d5f60]",children:"Returns a paginated list of all active quiz funnels published in your tenant workspace."}),e.jsxs("div",{className:"p-4 rounded-xl bg-[#1e293b] text-slate-100 text-xs font-mono relative",children:[e.jsx("button",{onClick:()=>o(JSON.stringify({success:!0,data:[{id:r,name:(s==null?void 0:s.sample_funnel_name)||"Instant Quote Quiz",slug:t,status:"published",total_views:1240,total_submissions:340,conversion_rate:"27.4%",created_at:"2026-10-15T09:30:00Z"}]},null,2),"funnels-json"),className:"absolute top-3 right-3 p-1 rounded-md bg-slate-700/60 hover:bg-slate-700 text-slate-300",title:"Copy Response",children:l==="funnels-json"?e.jsx(x,{className:"w-3.5 h-3.5 text-emerald-400"}):e.jsx(c,{className:"w-3.5 h-3.5"})}),e.jsx("pre",{className:"overflow-x-auto text-[11px] leading-relaxed",children:`{
  "success": true,
  "data": [
    {
      "id": ${r},
      "name": "${(s==null?void 0:s.sample_funnel_name)||"Instant Quote Quiz"}",
      "slug": "${t}",
      "status": "published",
      "total_views": 1240,
      "total_submissions": 340,
      "conversion_rate": "27.4%"
    }
  ]
}`})]})]}),e.jsxs("div",{className:"bg-white border border-[#e2e5e9] rounded-2xl p-6 shadow-xs space-y-4",children:[e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx("span",{className:"px-2 py-0.5 rounded text-[11px] font-bold bg-[#dcfae5] text-[#2f7a45]",children:"GET"}),e.jsxs("span",{className:"text-xs font-mono font-bold text-[#131416]",children:["/api/v1/funnels/",r,"/submissions"]})]}),e.jsx("p",{className:"text-xs text-[#5d5f60]",children:"Fetches all recorded leads with full question responses, calculate formulas, and visitor device metadata."}),e.jsx("div",{className:"p-4 rounded-xl bg-[#1e293b] text-slate-100 text-xs font-mono relative",children:e.jsx("pre",{className:"overflow-x-auto text-[11px] leading-relaxed",children:`{
  "success": true,
  "leads": [
    {
      "id": 1420,
      "respondent_name": "Sarah Connor",
      "email": "sarah@cyberdyne.io",
      "phone": "+1 (555) 019-2834",
      "calculated_quote": "₹14,500",
      "answers": {
        "project_type": "Full E-Commerce Stack",
        "budget": "₹10,000 - ₹30,000",
        "timeline": "Immediate (2 Weeks)"
      },
      "created_at": "2026-11-01T14:22:10Z"
    }
  ]
}`})})]})]}),n==="webhooks"&&e.jsx("div",{className:"space-y-6",children:e.jsxs("div",{className:"bg-white border border-[#e2e5e9] rounded-2xl p-6 shadow-xs space-y-4",children:[e.jsxs("div",{className:"flex items-start justify-between",children:[e.jsxs("div",{children:[e.jsx("h2",{className:"text-sm font-bold text-[#131416]",children:"Outbound Webhook Delivery"}),e.jsx("p",{className:"text-xs text-[#5d5f60]",children:"Real-time HTTP POST notification delivered directly to Zapier, Make, n8n, or your CRM webhook endpoint."})]}),e.jsx("span",{className:"px-2.5 py-1 rounded-md bg-[#dcfae5] text-[#2f7a45] text-[11px] font-bold",children:"HTTPS POST"})]}),e.jsx("div",{className:"space-y-2 text-xs text-[#5d5f60]",children:e.jsxs("p",{children:["Each outbound webhook contains an HMAC-SHA256 signature in the ",e.jsx("code",{className:"bg-[#f4f6f8] px-1 py-0.5 rounded text-[#131416]",children:"X-FilterFunnel-Signature"})," header (also mirrored to ",e.jsx("code",{className:"bg-[#f4f6f8] px-1 py-0.5 rounded text-[#131416]",children:"X-QFunnel-Signature"}),") so you can verify authenticity."]})}),e.jsxs("div",{className:"p-4 rounded-xl bg-[#1e293b] text-slate-100 text-xs font-mono relative",children:[e.jsx("button",{onClick:()=>o(JSON.stringify({event:"submission.completed",funnel_id:r,funnel_slug:t,session_id:"sess_99381bda7",timestamp:"2026-11-02T19:35:00Z",lead:{name:"Alex Johnson",email:"alex.j@enterprise.com",phone:"+1 415 555 2671"},quote:{raw_value:12500,formatted:"₹12,500"},responses:[{question_id:"q1",question:"Company Size",answer:"50-200 Employees"},{question_id:"q2",question:"Primary Goal",answer:"Scale Pipeline Velocity"}],tracking:{utm_source:"linkedin_ads",utm_campaign:"enterprise_growth"}},null,2),"webhook-json"),className:"absolute top-3 right-3 p-1 rounded-md bg-slate-700/60 hover:bg-slate-700 text-slate-300",title:"Copy Webhook Payload",children:l==="webhook-json"?e.jsx(x,{className:"w-3.5 h-3.5 text-emerald-400"}):e.jsx(c,{className:"w-3.5 h-3.5"})}),e.jsx("pre",{className:"overflow-x-auto text-[11px] leading-relaxed",children:`{
  "event": "submission.completed",
  "funnel_id": ${r},
  "funnel_slug": "${t}",
  "session_id": "sess_99381bda7",
  "timestamp": "2026-11-02T19:35:00Z",
  "lead": {
    "name": "Alex Johnson",
    "email": "alex.j@enterprise.com",
    "phone": "+1 415 555 2671"
  },
  "quote": {
    "raw_value": 12500,
    "formatted": "₹12,500"
  },
  "responses": [
    { "question": "Company Size", "answer": "50-200 Employees" },
    { "question": "Primary Goal", "answer": "Scale Pipeline Velocity" }
  ]
}`})]})]})}),n==="embed"&&e.jsxs("div",{className:"space-y-6",children:[e.jsxs("div",{className:"bg-white border border-[#e2e5e9] rounded-2xl p-6 shadow-xs space-y-4",children:[e.jsxs("div",{children:[e.jsx("h2",{className:"text-sm font-bold text-[#131416]",children:"A. Inline Responsive iFrame"}),e.jsx("p",{className:"text-xs text-[#5d5f60]",children:"Embed the quiz directly inside any container on your webpage."})]}),e.jsxs("div",{className:"p-4 rounded-xl bg-[#1e293b] text-slate-100 text-xs font-mono relative",children:[e.jsx("button",{onClick:()=>o(`<iframe
  src="${a}/quiz/${t}"
  width="100%"
  height="650"
  frameborder="0"
  style="border: none; border-radius: 16px; overflow: hidden;"
  allow="camera; microphone; autoplay"
></iframe>`,"iframe-snippet"),className:"absolute top-3 right-3 p-1 rounded-md bg-slate-700/60 hover:bg-slate-700 text-slate-300",title:"Copy Snippet",children:l==="iframe-snippet"?e.jsx(x,{className:"w-3.5 h-3.5 text-emerald-400"}):e.jsx(c,{className:"w-3.5 h-3.5"})}),e.jsx("pre",{className:"overflow-x-auto text-[11px] leading-relaxed",children:`<iframe
  src="${a}/quiz/${t}"
  width="100%"
  height="650"
  frameborder="0"
  style="border: none; border-radius: 16px; overflow: hidden;"
  allow="camera; microphone; autoplay"
></iframe>`})]})]}),e.jsxs("div",{className:"bg-white border border-[#e2e5e9] rounded-2xl p-6 shadow-xs space-y-4",children:[e.jsxs("div",{children:[e.jsx("h2",{className:"text-sm font-bold text-[#131416]",children:"B. Standalone Hosted Link"}),e.jsx("p",{className:"text-xs text-[#5d5f60]",children:"Send visitors directly to the distraction-free standalone quiz runner."})]}),e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("input",{type:"text",readOnly:!0,value:`${a}/quiz/${t}`,className:"flex-1 px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs font-mono text-[#131416] bg-[#f8fafc]"}),e.jsxs("button",{type:"button",onClick:()=>o(`${a}/quiz/${t}`,"direct-url"),className:"px-3.5 py-2 rounded-xl bg-[#1d5fd6] text-white text-xs font-semibold hover:bg-[#154bb3] transition flex items-center gap-1.5",children:[l==="direct-url"?e.jsx(x,{className:"w-3.5 h-3.5"}):e.jsx(c,{className:"w-3.5 h-3.5"}),e.jsx("span",{children:"Copy URL"})]}),e.jsx("a",{href:`${a}/quiz/${t}`,target:"_blank",rel:"noreferrer",className:"p-2 rounded-xl border border-[#e2e5e9] text-[#5d5f60] hover:text-[#131416] hover:bg-[#f8fafc] transition",title:"Open in new tab",children:e.jsx(g,{className:"w-4 h-4"})})]})]})]})]})};export{S as SuperadminDocs};
