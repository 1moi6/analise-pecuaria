import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, Cell, ResponsiveContainer,
         LineChart, Line } from "recharts";

// ─── Paleta: cinza neutro + índigo ────────────────────────
const C = {
  bg:        "#f4f5f7",
  surface:   "#ffffff",
  surfaceAlt:"#f9fafb",
  border:    "#e2e4e9",
  borderStr: "#d0d4dc",
  indigo:    "#5b5bd6",
  indigoDim: "#8b8be8",
  indigoSoft:"#ededfb",
  green:     "#16a34a",
  greenSoft: "#dcfce7",
  amber:     "#d97706",
  amberSoft: "#fef3c7",
  red:       "#dc2626",
  redSoft:   "#fee2e2",
  text:      "#111827",
  textMid:   "#4b5563",
  textDim:   "#9ca3af",
  white:     "#ffffff",
};

function calcular(p) {
  const fator = 0.52;
  const pi = +p.peso_inicial, pf = +p.peso_final;
  const gpd = +p.gpd, qtd = +p.quantidade;
  const arrobasCompra = pi * fator / 15;
  const valorAquisicaoAnimal = arrobasCompra * +p.valor_arroba_compra;
  const pesoAGanhar = pf - pi;
  const meses = (pesoAGanhar / (gpd / 1000)) / 30;
  const dias = meses * 30;
  const pesoMedio = (pi + pf) / 2;
  const s1pkg  = +p.sup1_preco_saco / (+p.sup1_kg_saco || 30);
  const s1cons = pesoMedio * (+p.sup1_percentual / 100);
  const s1dia  = s1cons * s1pkg;
  const custoReposicao    = valorAquisicaoAnimal * qtd;
  const custoArrendamento = +p.arrendamento_cab_mes * qtd * meses;
  const custoMaoObra      = (+p.salarios_encargos || 0) * meses;
  const custoSup          = s1dia * qtd * dias;
  const custoOutras       = (+p.outras_despesas_cab_mes || 0) * qtd * meses;
  const custoTotal        = custoReposicao + custoArrendamento + custoMaoObra + custoSup + custoOutras;
  const arrobasVenda  = pf * fator / 15;
  const receitaTotal  = arrobasVenda * +p.valor_arroba_venda * qtd;
  const resultadoTotal  = receitaTotal - custoTotal;
  const margemPct       = receitaTotal ? resultadoTotal / receitaTotal * 100 : 0;
  const resultadoAnimal = resultadoTotal / qtd;
  const custoOpCabMes   = (custoArrendamento + custoMaoObra + custoSup + custoOutras) / qtd / meses;
  const custoProdCab    = custoTotal / qtd;
  return { pesoAGanhar, meses, pesoMedio, valorAquisicaoAnimal, arrobasVenda,
           s1pkg, s1cons, s1dia, custoReposicao, custoArrendamento, custoMaoObra,
           custoSup, custoOutras, custoTotal, receitaTotal, resultadoTotal,
           margemPct, resultadoAnimal, custoOpCabMes, custoProdCab };
}

function sensibilidade(p, rBase) {
  const steps = 9, range = 0.20;
  const arr9 = b => Array.from({length: steps}, (_, i) =>
    b + b * range * (i - Math.floor(steps/2)) / Math.floor(steps/2));

  // Curva densa (40 pts, ±40%) para o gráfico de break-even
  const arr40 = b => Array.from({length: 40}, (_, i) =>
    b * (0.60 + i * 0.80/39));

  const variar = (chave, vals, extra={}) => vals.map(v => {
    const r2 = calcular({...p, [chave]: v});
    return { value: v, resultado: r2.resultadoAnimal,
             delta: r2.resultadoAnimal - rBase.resultadoAnimal, ...extra };
  });

  const variarGpd = (vals) => vals.map(v => {
    const r2 = calcular({...p, gpd: v});
    return { value: v, resultado: r2.resultadoAnimal,
             delta: r2.resultadoAnimal - rBase.resultadoAnimal,
             meses: r2.meses };
  });

  const base = { arroba: +p.valor_arroba_venda, sup: +p.sup1_preco_saco, gpd: +p.gpd };
  return {
    arroba:      variar("valor_arroba_venda", arr9(base.arroba)),
    sup:         variar("sup1_preco_saco",    arr9(base.sup)),
    gpd:         variarGpd(arr9(base.gpd)),
    arrobaCurva: variar("valor_arroba_venda", arr40(base.arroba)),
    supCurva:    variar("sup1_preco_saco",    arr40(base.sup)),
    gpdCurva:    variarGpd(arr40(base.gpd)),
    base,
  };
}

function breakEven(p, chave, positiveGood) {
  if (positiveGood) {
    let lo = +p[chave] * 0.01, hi = +p[chave];
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      calcular({...p, [chave]: mid}).resultadoTotal > 0 ? hi = mid : lo = mid;
      if (hi - lo < 0.01) break;
    }
    return (lo + hi) / 2;
  } else {
    let lo = +p[chave], hi = +p[chave] * 15;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      calcular({...p, [chave]: mid}).resultadoTotal > 0 ? lo = mid : hi = mid;
      if (hi - lo < 0.01) break;
    }
    return (lo + hi) / 2;
  }
}

const brl = v => v == null ? "—" :
  `R$ ${v.toLocaleString("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:2})}`;
const pct = v => `${v.toFixed(1)}%`;

function Field({ label, value, onChange, type="number", step, min }) {
  return (
    <div style={{display:"flex",flexDirection:"column",gap:5}}>
      <label style={{fontSize:12,fontWeight:500,color:C.textMid}}>{label}</label>
      <input
        type={type} value={value} step={step} min={min}
        onChange={e => onChange(e.target.value)}
        style={{background:C.white,border:`1.5px solid ${C.border}`,color:C.text,
                padding:"9px 12px",fontSize:14,fontFamily:"inherit",
                borderRadius:8,outline:"none",width:"100%",boxSizing:"border-box",
                transition:"border-color 0.15s,box-shadow 0.15s"}}
        onFocus={e=>{e.target.style.borderColor=C.indigo;e.target.style.boxShadow=`0 0 0 3px ${C.indigoSoft}`;}}
        onBlur={e =>{e.target.style.borderColor=C.border; e.target.style.boxShadow="none";}}
      />
    </div>
  );
}

function Card({ children, style }) {
  return (
    <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,
                 padding:"18px 20px",marginBottom:14,boxShadow:"0 1px 3px #0000000a",...style}}>
      {children}
    </div>
  );
}

function CardTitle({ children }) {
  return <div style={{fontSize:11,fontWeight:600,color:C.textDim,letterSpacing:0.8,
                      textTransform:"uppercase",marginBottom:14}}>{children}</div>;
}

function KPI({ label, value, sub, color, bg }) {
  return (
    <div style={{background:bg||C.surface,border:`1px solid ${C.border}`,borderRadius:12,
                 padding:"16px 18px",boxShadow:"0 1px 3px #0000000a"}}>
      <div style={{fontSize:12,fontWeight:500,color:C.textMid,marginBottom:6}}>{label}</div>
      <div style={{fontSize:22,fontWeight:700,color:color||C.text,lineHeight:1}}>{value}</div>
      {sub && <div style={{fontSize:12,color:C.textDim,marginTop:5}}>{sub}</div>}
    </div>
  );
}

function SensChart({ data, baseValue, label, fmt, isGpd=false }) {
  return (
    <Card>
      <CardTitle>{label}</CardTitle>
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={data} margin={{top:2,right:4,left:0,bottom:2}}>
          <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false}/>
          <XAxis dataKey="value" tickFormatter={v=>fmt(v)}
                 tick={{fill:C.textDim,fontSize:10}} axisLine={false} tickLine={false}/>
          <YAxis tickFormatter={v=>`${(v/1000).toFixed(0)}k`}
                 tick={{fill:C.textDim,fontSize:10}} axisLine={false} tickLine={false} width={38}/>
          <Tooltip
            formatter={(v,_,props)=>{
              const lines = [[brl(v),"Resultado/Animal"]];
              if (isGpd && props?.payload?.meses!=null)
                lines.push([`${props.payload.meses.toFixed(1)} meses`,"Duração do ciclo"]);
              return lines;
            }}
            labelFormatter={v=>`${label}: ${fmt(parseFloat(v))}`}
            contentStyle={{background:C.white,border:`1px solid ${C.border}`,borderRadius:8,
                           fontSize:12,color:C.text,boxShadow:"0 4px 12px #00000014"}}
          />
          <ReferenceLine y={0} stroke={C.red} strokeDasharray="4 2" strokeOpacity={0.5}/>
          <Bar dataKey="resultado" radius={[4,4,0,0]}>
            {data.map((d,i) => (
              <Cell key={i} fill={d.resultado>=0?C.indigo:C.red}
                    opacity={Math.abs(d.value-baseValue)<baseValue*0.02?1:0.4}/>
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );
}

function SensLine({ curva, baseValue, beValue, label, fmt, isGpd=false }) {
  // Ponto de break-even marcado na curva
  const bePt = curva.reduce((acc, d) =>
    Math.abs(d.resultado) < Math.abs(acc.resultado) ? d : acc, curva[0]);

  const CustomDot = (props) => {
    const { cx, cy, payload } = props;
    if (Math.abs(payload.value - baseValue) < baseValue * 0.02)
      return <circle cx={cx} cy={cy} r={5} fill={C.indigo} stroke={C.white} strokeWidth={2}/>;
    if (Math.abs(payload.value - bePt.value) < bePt.value * 0.03)
      return <circle cx={cx} cy={cy} r={5} fill={C.red} stroke={C.white} strokeWidth={2}/>;
    return null;
  };

  return (
    <Card>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}}>
        <CardTitle style={{marginBottom:0}}>{label} — Curva de Break-even</CardTitle>
        <div style={{display:"flex",gap:16,fontSize:11,color:C.textDim,flexShrink:0}}>
          <span><span style={{color:C.indigo,fontWeight:600}}>●</span> Cenário base</span>
          <span><span style={{color:C.red,fontWeight:600}}>●</span> Break-even: {fmt(beValue)}</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={curva} margin={{top:8,right:8,left:0,bottom:2}}>
          <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false}/>
          <XAxis dataKey="value" tickFormatter={v=>fmt(v)}
                 tick={{fill:C.textDim,fontSize:10}} axisLine={false} tickLine={false} interval={4}/>
          <YAxis tickFormatter={v=>`${(v/1000).toFixed(0)}k`}
                 tick={{fill:C.textDim,fontSize:10}} axisLine={false} tickLine={false} width={38}/>
          <Tooltip
            formatter={(v,_,props)=>{
              const lines = [[brl(v),"Resultado/Animal"]];
              if (isGpd && props?.payload?.meses!=null)
                lines.push([`${props.payload.meses.toFixed(1)} meses`,"Duração do ciclo"]);
              return lines;
            }}
            labelFormatter={v=>`${label}: ${fmt(parseFloat(v))}`}
            contentStyle={{background:C.white,border:`1px solid ${C.border}`,borderRadius:8,
                           fontSize:12,color:C.text,boxShadow:"0 4px 12px #00000014"}}
          />
          <ReferenceLine y={0} stroke={C.red} strokeDasharray="5 3"
                         label={{value:"Break-even",position:"insideTopLeft",
                                 fontSize:10,fill:C.red,fontWeight:600}}/>
          <ReferenceLine x={beValue} stroke={C.red} strokeDasharray="3 3" strokeOpacity={0.5}/>
          <ReferenceLine x={baseValue} stroke={C.indigo} strokeDasharray="3 3" strokeOpacity={0.5}/>
          <Line type="monotone" dataKey="resultado" stroke={C.indigo} strokeWidth={2.5}
                dot={<CustomDot/>} activeDot={{r:4,fill:C.indigo}}/>
        </LineChart>
      </ResponsiveContainer>
      {/* Resumo numérico */}
      <div style={{display:"flex",gap:12,marginTop:12,paddingTop:12,borderTop:`1px solid ${C.border}`}}>
        <div style={{flex:1,background:C.indigoSoft,borderRadius:8,padding:"8px 12px"}}>
          <div style={{fontSize:10,color:C.indigo,fontWeight:600,textTransform:"uppercase",letterSpacing:0.5}}>
            Cenário base
          </div>
          <div style={{fontSize:13,fontWeight:700,color:C.indigo,marginTop:2}}>{fmt(baseValue)}</div>
        </div>
        <div style={{flex:1,background:C.redSoft,borderRadius:8,padding:"8px 12px"}}>
          <div style={{fontSize:10,color:C.red,fontWeight:600,textTransform:"uppercase",letterSpacing:0.5}}>
            Break-even
          </div>
          <div style={{fontSize:13,fontWeight:700,color:C.red,marginTop:2}}>{fmt(beValue)}</div>
        </div>
        <div style={{flex:1,background:C.surfaceAlt,borderRadius:8,padding:"8px 12px"}}>
          <div style={{fontSize:10,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:0.5}}>
            Margem de segurança
          </div>
          <div style={{fontSize:13,fontWeight:700,color:C.textMid,marginTop:2}}>
            {pct(Math.abs((baseValue-beValue)/baseValue*100))}
          </div>
        </div>
      </div>
    </Card>
  );
}

const DEFAULTS = {
  fazenda:"Fazenda Lírio dos Vales", municipio:"Nova Brasilândia - MT",
  descricao:"Bezerras (recria)", quantidade:100,
  peso_inicial:180, peso_final:360, gpd:600,
  valor_arroba_compra:300, valor_arroba_venda:290,
  arrendamento_cab_mes:10, salarios_encargos:0,
  sup1_preco_saco:90, sup1_kg_saco:30, sup1_percentual:0.3,
  outras_despesas_cab_mes:0,
};

export default function App() {
  const [tab, setTab]                 = useState("params");
  const [params, setParams]           = useState(DEFAULTS);
  const [resultado, setResultado]     = useState(null);
  const [sens, setSens]               = useState(null);
  const [diagnostico, setDiagnostico] = useState(null);
  const [loading, setLoading]         = useState(false);
  const [erro, setErro]               = useState(null);

  const set = k => v => setParams(prev => ({...prev, [k]: v}));

  async function calcularTudo() {
    setErro(null); setLoading(true);
    try {
      const pi = +params.peso_inicial, pf = +params.peso_final;
      if (!+params.quantidade || +params.quantidade<=0) throw new Error("Quantidade inválida.");
      if (!pi||pi<=0)  throw new Error("Peso inicial inválido.");
      if (!pf||pf<=pi) throw new Error("Peso final deve ser maior que o inicial.");
      if (!+params.gpd) throw new Error("GMD inválido.");
      if (!+params.valor_arroba_venda) throw new Error("Arroba de venda inválida.");
      if (!+params.sup1_preco_saco)    throw new Error("Preço do saco inválido.");
      if (!+params.sup1_percentual)    throw new Error("Percentual de suplementação inválido.");

      const r = calcular(params);
      const s = sensibilidade(params, r);
      setResultado(r); setSens(s); setDiagnostico(null);
      setTab("resultados");

      const beA = breakEven(params,"valor_arroba_venda",true);
      const beS = breakEven(params,"sup1_preco_saco",false);
      const prompt = `Você é um consultor pecuário experiente. Com base nos dados abaixo, escreva um diagnóstico conciso (3-4 frases) em português sobre a viabilidade desta operação, destacando o principal risco e uma recomendação prática. Seja direto e técnico.

Fazenda: ${params.fazenda} | Lote: ${params.descricao} | ${params.quantidade} cab
Ciclo: ${params.peso_inicial}→${params.peso_final} kg | GMD: ${params.gpd} g/dia | ${r.meses.toFixed(1)} meses
Receita: ${brl(r.receitaTotal)} | Custo: ${brl(r.custoTotal)} | Resultado: ${brl(r.resultadoTotal)}
Margem: ${r.margemPct.toFixed(1)}% | Resultado/animal: ${brl(r.resultadoAnimal)}
Suplementação: ${brl(r.custoSup)} (proteinado 0,3% PV, ${brl(+params.sup1_preco_saco)}/sc)
Break-even arroba: ${brl(beA)}/@ | Break-even proteinado: ${brl(beS)}/sc`;

      try {
        const resp = await fetch("https://api.anthropic.com/v1/messages",{
          method:"POST",
          headers:{"Content-Type":"application/json","anthropic-dangerous-direct-browser-access":"true"},
          body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1000,
                               messages:[{role:"user",content:prompt}]}),
        });
        const data = await resp.json();
        setDiagnostico(data.content?.[0]?.text||null);
      } catch { setDiagnostico(null); }

    } catch(e) { setErro(e.message); }
    setLoading(false);
  }

  const margemColor = resultado
    ? resultado.margemPct>=25 ? C.green : resultado.margemPct>=10 ? C.amber : C.red : C.text;
  const margemBg = resultado
    ? resultado.margemPct>=25 ? C.greenSoft : resultado.margemPct>=10 ? C.amberSoft : C.redSoft : C.surface;

  const beArroba = resultado ? breakEven(params,"valor_arroba_venda",true) : null;
  const beSup    = resultado ? breakEven(params,"sup1_preco_saco",false)   : null;
  const beGpd    = resultado ? (()=>{
    let lo=+params.gpd*0.05, hi=+params.gpd;
    for(let i=0;i<60;i++){
      const mid=(lo+hi)/2;
      calcular({...params,gpd:mid}).resultadoTotal>0?hi=mid:lo=mid;
      if(hi-lo<0.1)break;
    }
    return(lo+hi)/2;
  })() : null;

  const TABS=[
    {id:"params",label:"Parâmetros"},
    {id:"resultados",label:"Resultados",locked:!resultado},
    {id:"sens",label:"Sensibilidade",locked:!sens},
  ];

  return (
    <div style={{minHeight:"100vh",background:C.bg,
                 fontFamily:"'Inter','Segoe UI',system-ui,sans-serif",color:C.text}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        input::-webkit-inner-spin-button{-webkit-appearance:none}
        @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        .fade-in{animation:fadeIn 0.3s ease forwards}
        ::-webkit-scrollbar{width:6px}
        ::-webkit-scrollbar-track{background:${C.bg}}
        ::-webkit-scrollbar-thumb{background:${C.borderStr};border-radius:3px}
      `}</style>

      {/* Header */}
      <div style={{background:C.white,borderBottom:`1px solid ${C.border}`,
                   boxShadow:"0 1px 3px #0000000a",position:"sticky",top:0,zIndex:10}}>
        <div style={{maxWidth:860,margin:"0 auto",padding:"0 24px"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",
                       paddingTop:16,paddingBottom:12}}>
            <div style={{display:"flex",alignItems:"center",gap:12}}>
              <div style={{width:38,height:38,borderRadius:10,background:C.indigo,
                           display:"flex",alignItems:"center",justifyContent:"center",fontSize:20}}>
                🐄
              </div>
              <div>
                <div style={{fontSize:17,fontWeight:700,color:C.text}}>Viabilidade Pecuária</div>
                <div style={{fontSize:12,color:C.textDim,marginTop:1}}>Recria · Engorda · Suplementação a pasto</div>
              </div>
            </div>
            {resultado && (
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:13,fontWeight:600,color:C.text}}>{params.fazenda}</div>
                <div style={{fontSize:11,color:C.textDim}}>{params.descricao} · {resultado.meses.toFixed(1)} meses</div>
              </div>
            )}
          </div>
          <div style={{display:"flex",gap:2}}>
            {TABS.map(t=>{
              const active=tab===t.id;
              return(
                <button key={t.id} disabled={t.locked} onClick={()=>setTab(t.id)}
                  style={{padding:"9px 20px",fontSize:13,fontWeight:active?600:500,
                          cursor:t.locked?"default":"pointer",border:"none",background:"transparent",
                          color:active?C.indigo:t.locked?C.textDim:C.textMid,fontFamily:"inherit",
                          borderBottom:active?`2.5px solid ${C.indigo}`:"2.5px solid transparent",
                          transition:"all 0.15s",whiteSpace:"nowrap"}}>
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div style={{maxWidth:860,margin:"0 auto",padding:"28px 24px"}}>

        {/* PARÂMETROS */}
        {tab==="params"&&(
          <div>
            <Card>
              <CardTitle>Identificação</CardTitle>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:14}}>
                <Field label="Fazenda"   value={params.fazenda}   onChange={set("fazenda")}   type="text"/>
                <Field label="Município" value={params.municipio} onChange={set("municipio")} type="text"/>
              </div>
              <Field label="Descrição do lote" value={params.descricao} onChange={set("descricao")} type="text"/>
            </Card>
            <Card>
              <CardTitle>Rebanho</CardTitle>
              <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14}}>
                <Field label="Quantidade (cab)"  value={params.quantidade}   onChange={set("quantidade")}   min="1"/>
                <Field label="GMD (g/dia)"       value={params.gpd}          onChange={set("gpd")}          min="1"/>
                <Field label="Peso inicial (kg)" value={params.peso_inicial} onChange={set("peso_inicial")} min="1"/>
                <Field label="Peso final (kg)"   value={params.peso_final}   onChange={set("peso_final")}   min="1"/>
              </div>
            </Card>
            <Card>
              <CardTitle>Mercado</CardTitle>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                <Field label="Arroba de compra (R$/@)" value={params.valor_arroba_compra} onChange={set("valor_arroba_compra")} step="1"/>
                <Field label="Arroba de venda (R$/@)"  value={params.valor_arroba_venda}  onChange={set("valor_arroba_venda")}  step="1"/>
              </div>
            </Card>
            <Card>
              <CardTitle>Custos Operacionais</CardTitle>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14}}>
                <Field label="Arrendamento (R$/cab/mês)"    value={params.arrendamento_cab_mes}    onChange={set("arrendamento_cab_mes")}    step="0.5"/>
                <Field label="Salários/encargos (R$/mês)"   value={params.salarios_encargos}       onChange={set("salarios_encargos")}       step="100"/>
                <Field label="Outras despesas (R$/cab/mês)" value={params.outras_despesas_cab_mes} onChange={set("outras_despesas_cab_mes")} step="0.5"/>
              </div>
            </Card>
            <Card>
              <CardTitle>Suplementação — Proteinado</CardTitle>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14}}>
                <Field label="Preço/saco (R$)"  value={params.sup1_preco_saco} onChange={set("sup1_preco_saco")} step="1"/>
                <Field label="Kg/saco"          value={params.sup1_kg_saco}    onChange={set("sup1_kg_saco")}    step="1"/>
                <Field label="% PV/dia (ex: 0,3)" value={params.sup1_percentual} onChange={set("sup1_percentual")} step="0.1"/>
              </div>
            </Card>
            {erro&&(
              <div style={{background:C.redSoft,border:"1px solid #fca5a5",color:C.red,
                           fontSize:13,padding:"10px 14px",borderRadius:8,marginBottom:14}}>
                ⚠ {erro}
              </div>
            )}
            <button onClick={calcularTudo} disabled={loading}
              style={{width:"100%",padding:"13px 0",background:loading?C.indigoDim:C.indigo,
                      color:C.white,border:"none",borderRadius:10,fontSize:14,fontWeight:600,
                      cursor:loading?"not-allowed":"pointer",fontFamily:"inherit",
                      boxShadow:`0 2px 8px ${C.indigo}44`,transition:"all 0.15s"}}>
              {loading?"Calculando...":"Calcular Viabilidade →"}
            </button>
          </div>
        )}

        {/* RESULTADOS */}
        {tab==="resultados"&&resultado&&(
          <div className="fade-in">
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:14}}>
              <KPI label="Resultado Total" value={brl(resultado.resultadoTotal)}
                   sub={`${brl(resultado.resultadoAnimal)} por animal`}
                   color={resultado.resultadoTotal>=0?C.green:C.red}
                   bg={resultado.resultadoTotal>=0?C.greenSoft:C.redSoft}/>
              <KPI label="Margem" value={pct(resultado.margemPct)}
                   sub={`Receita total ${brl(resultado.receitaTotal)}`}
                   color={margemColor} bg={margemBg}/>
              <KPI label="Custo de Produção/cab" value={brl(resultado.custoProdCab)}
                   sub={`${brl(resultado.custoOpCabMes)}/cab/mês`}
                   color={C.indigo} bg={C.indigoSoft}/>
            </div>

            {diagnostico?(
              <Card style={{borderLeft:`3px solid ${C.indigo}`,background:C.indigoSoft}}>
                <div style={{fontSize:11,fontWeight:600,color:C.indigo,letterSpacing:0.8,
                             textTransform:"uppercase",marginBottom:8}}>◈ Diagnóstico</div>
                <div style={{fontSize:14,lineHeight:1.75,color:C.text}}>{diagnostico}</div>
              </Card>
            ):loading?(
              <Card><div style={{fontSize:13,color:C.textDim,fontStyle:"italic"}}>Gerando diagnóstico...</div></Card>
            ):null}

            <Card>
              <CardTitle>Ciclo</CardTitle>
              <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:16}}>
                {[["Duração",`${resultado.meses.toFixed(1)} meses`],
                  ["Peso a ganhar",`${resultado.pesoAGanhar} kg`],
                  ["Aquisição/cab",brl(resultado.valorAquisicaoAnimal)],
                  ["Arrobas/venda",`${resultado.arrobasVenda.toFixed(2)} @`]
                ].map(([l,v])=>(
                  <div key={l}>
                    <div style={{fontSize:11,fontWeight:500,color:C.textDim,marginBottom:4}}>{l}</div>
                    <div style={{fontSize:16,fontWeight:600,color:C.text}}>{v}</div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <CardTitle>Composição de Custos</CardTitle>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
                <thead>
                  <tr style={{borderBottom:`2px solid ${C.border}`}}>
                    {["Item","Total","% do custo","/cab/mês"].map((h,i)=>(
                      <th key={h} style={{textAlign:i>0?"right":"left",padding:"6px 10px",
                                          fontSize:11,fontWeight:600,color:C.textDim,
                                          textTransform:"uppercase",letterSpacing:0.5}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[["Reposição",resultado.custoReposicao,null],
                    ["Arrendamento",resultado.custoArrendamento,+params.arrendamento_cab_mes],
                    ["Mão de Obra",resultado.custoMaoObra,null],
                    ["Suplementação",resultado.custoSup,resultado.s1dia*30],
                    ["Outras",resultado.custoOutras,+params.outras_despesas_cab_mes],
                  ].map(([label,val,mes],i)=>(
                    <tr key={label} style={{background:i%2?C.surfaceAlt:C.surface,
                                            borderBottom:`1px solid ${C.border}`}}>
                      <td style={{padding:"9px 10px",fontWeight:500}}>{label}</td>
                      <td style={{padding:"9px 10px",textAlign:"right",fontWeight:600}}>{brl(val)}</td>
                      <td style={{padding:"9px 10px",textAlign:"right"}}>
                        <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:8}}>
                          <div style={{height:6,borderRadius:3,background:C.indigoSoft,width:60,overflow:"hidden",flexShrink:0}}>
                            <div style={{height:"100%",background:C.indigo,borderRadius:3,
                                         width:`${Math.max(2,Math.round(val/resultado.custoTotal*100))}%`}}/>
                          </div>
                          <span style={{color:C.textMid,minWidth:38,textAlign:"right"}}>
                            {pct(val/resultado.custoTotal*100)}
                          </span>
                        </div>
                      </td>
                      <td style={{padding:"9px 10px",textAlign:"right",color:C.textMid}}>
                        {mes!=null?brl(mes):"—"}
                      </td>
                    </tr>
                  ))}
                  <tr style={{background:C.indigoSoft}}>
                    <td style={{padding:"9px 10px",color:C.indigo,fontWeight:700}}>Total</td>
                    <td style={{padding:"9px 10px",textAlign:"right",color:C.indigo,fontWeight:700}}>{brl(resultado.custoTotal)}</td>
                    <td/>
                    <td style={{padding:"9px 10px",textAlign:"right",color:C.indigo,fontWeight:600}}>{brl(resultado.custoOpCabMes)}</td>
                  </tr>
                </tbody>
              </table>
            </Card>

            <Card>
              <CardTitle>Break-even — Margem de Segurança</CardTitle>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
                <thead>
                  <tr style={{borderBottom:`2px solid ${C.border}`}}>
                    {["Variável","Base","Break-even","Margem de segurança"].map((h,i)=>(
                      <th key={h} style={{textAlign:i>0?"right":"left",padding:"6px 10px",
                                          fontSize:11,fontWeight:600,color:C.textDim,
                                          textTransform:"uppercase",letterSpacing:0.5}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    {label:"Arroba de venda",base:+params.valor_arroba_venda,be:beArroba,fmt:v=>brl(v),pg:true},
                    {label:"Proteinado",      base:+params.sup1_preco_saco,  be:beSup,   fmt:v=>`${brl(v)}/sc`,pg:false},
                    {label:"GMD",             base:+params.gpd,              be:beGpd,   fmt:v=>`${v.toFixed(0)} g/dia`,pg:true},
                  ].map(({label,base,be,fmt,pg})=>{
                    const margin=pg?(base-be)/base*100:(be-base)/base*100;
                    const safe=margin>15;
                    return(
                      <tr key={label} style={{borderBottom:`1px solid ${C.border}`}}>
                        <td style={{padding:"10px 10px",fontWeight:500}}>{label}</td>
                        <td style={{padding:"10px 10px",textAlign:"right",color:C.textMid}}>{fmt(base)}</td>
                        <td style={{padding:"10px 10px",textAlign:"right",fontWeight:600,
                                    color:safe?C.green:C.amber}}>{fmt(be)}</td>
                        <td style={{padding:"10px 10px",textAlign:"right"}}>
                          <span style={{background:safe?C.greenSoft:C.amberSoft,
                                        color:safe?C.green:C.amber,padding:"3px 10px",
                                        borderRadius:20,fontSize:12,fontWeight:600}}>
                            {pct(Math.abs(margin))} {pg?"de queda":"de alta"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>

            <button onClick={()=>setTab("sens")}
              style={{width:"100%",padding:"11px 0",background:"transparent",
                      border:`1.5px solid ${C.indigo}`,color:C.indigo,borderRadius:10,
                      fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
              Ver Análise de Sensibilidade →
            </button>
          </div>
        )}

        {/* SENSIBILIDADE */}
        {tab==="sens"&&sens&&(
          <div className="fade-in">
            <div style={{fontSize:13,color:C.textMid,marginBottom:20,lineHeight:1.7,
                         background:C.white,padding:"12px 16px",borderRadius:10,border:`1px solid ${C.border}`}}>
              <strong>Barras:</strong> variação de ±20% em 9 cenários, demais variáveis fixas no base.{" "}
              <strong>Curvas:</strong> range ±40% com ponto de break-even marcado.{" "}
              <span style={{color:C.indigo,fontWeight:600}}>●</span> base ·{" "}
              <span style={{color:C.red,fontWeight:600}}>●</span> break-even.
            </div>

            <SensChart data={sens.arroba} baseValue={sens.base.arroba}
              label="Arroba de Venda (R$/@)" fmt={v=>`R$${v.toFixed(0)}`}/>
            <SensLine curva={sens.arrobaCurva} baseValue={sens.base.arroba} beValue={beArroba}
              label="Arroba de Venda (R$/@)" fmt={v=>brl(v)}/>

            <SensChart data={sens.sup} baseValue={sens.base.sup}
              label="Preço do Proteinado (R$/sc)" fmt={v=>`R$${v.toFixed(0)}`}/>
            <SensLine curva={sens.supCurva} baseValue={sens.base.sup} beValue={beSup}
              label="Preço do Proteinado (R$/sc)" fmt={v=>`${brl(v)}/sc`}/>

            <SensChart data={sens.gpd} baseValue={sens.base.gpd}
              label="GMD (g/dia)" fmt={v=>`${v.toFixed(0)}`} isGpd={true}/>
            <SensLine curva={sens.gpdCurva} baseValue={sens.base.gpd} beValue={beGpd}
              label="GMD (g/dia)" fmt={v=>`${v.toFixed(0)} g/dia`} isGpd={true}/>
          </div>
        )}

        {/* Vazio */}
        {(tab==="resultados"||tab==="sens")&&!resultado&&(
          <div style={{textAlign:"center",padding:"80px 0"}}>
            <div style={{fontSize:48,marginBottom:16}}>🐄</div>
            <div style={{fontSize:15,fontWeight:600,color:C.textMid,marginBottom:6}}>Nenhum cálculo realizado</div>
            <div style={{fontSize:13,color:C.textDim,marginBottom:24}}>Preencha os parâmetros e clique em Calcular</div>
            <button onClick={()=>setTab("params")}
              style={{padding:"9px 24px",background:C.indigo,color:C.white,border:"none",
                      borderRadius:8,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
              ← Ir para Parâmetros
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
