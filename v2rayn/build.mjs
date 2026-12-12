// SPDX-License-Identifier: GPL-2.0-only
// Shadowrocket source profiles are in ../SR_blacklist_*.conf.
// Upstream rule data: blackmatrix7/ios_rule_script (see README and LICENSE).
import { readFileSync, writeFileSync } from "node:fs";
import { isIP } from "node:net";

function convert(source, upstream) {
  const rules = [];
  const skipped = [];
  const seen = new Set();
  function add(remarks, outboundTag, kind, vals) {
    const clean = [...new Set(vals)].filter((v) => {
      const key = JSON.stringify([outboundTag, kind, v]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (clean.length) rules.push({ remarks, outboundTag, enabled: true, [kind]: clean });
  }
  function category(lines, action, name) {
    const domains = [], ips = [];
    for (let fields of lines) {
      const [type, value] = fields;
      if (!value) throw new Error("Missing value in " + name);
      if (type === "USER-AGENT") { skipped.push(name + ": USER-AGENT"); continue; }
      if (type === "IP-CIDR" || type === "IP-CIDR6") {
        if (!/^[0-9a-f:.]+\/\d{1,3}$/i.test(value)) throw new Error("Bad CIDR: " + value);
        ips.push(value); continue;
      }
      const prefix = {"DOMAIN": "full:", "DOMAIN-SUFFIX": "domain:", "DOMAIN-KEYWORD": "keyword:"}[type];
      if (!prefix || !/^[a-z0-9_.-]+$/i.test(value)) throw new Error("Unsupported matcher: " + type + " " + value);
      domains.push(prefix + value.toLowerCase());
    }
    add(name + " · 域名", action, "domain", domains);
    add(name + " · IP", action, "ip", ips);
  }
  const actions = {DIRECT: "direct", PROXY: "proxy"};
  const skip = (source.match(/^skip-proxy\s*=\s*(.+)$/m)?.[1] ?? "").split(",").map(x => x.trim()).filter(Boolean);
  add("系统与局域网绕过", "direct", "domain", skip.filter(v=>!v.includes("/")).map(v=>v.startsWith("*.")?"domain:"+v.slice(2):"full:"+v));
  add("本地和保留网段绕过", "direct", "ip", skip.filter(v=>v.includes("/")));
  let inRules=false, buffer=[], current=null, final=false;
  const flush=()=>{if(buffer.length) category(buffer,current,current==="proxy"?"原配置代理域名":"原配置直连域名");buffer=[];current=null;};
  for(const line of source.split(/\r?\n/).map(x=>x.trim())) {
    if(line.startsWith("[")) {flush();inRules=line==="[Rule]";continue;}
    if(!inRules || !line || line.startsWith("#")) continue;
    if(final) throw new Error("Rules after FINAL");
    const fields=line.split(",").map(x=>x.trim());const [type,v,p]=fields;
    if(type==="FINAL") {
      flush(); if(v!=="DIRECT") throw new Error("Expected FINAL,DIRECT");
      rules.push({remarks:"其余流量直连",outboundTag:"direct",enabled:true,port:"0-65535"});
      final=true;continue;
    }
    if(!(p in actions)) throw new Error("Unsupported policy: "+p);
    if(type==="RULE-SET") {
      flush();const list=upstream[v];if(!list) throw new Error("Missing source "+v);
      const key=v.split("/").pop().replace(/\.list$/,"");
      category(list.split(/\r?\n/).map(x=>x.trim()).filter(x=>x && !x.startsWith("#")&&!x.startsWith("//")).map(x=>x.split(",").map(v=>v.trim())),actions[p],key);
    } else {
      if(current!==actions[p]) flush();
      current=actions[p];buffer.push(fields);
    }
  }
  flush();
  if(!final) throw new Error("Missing FINAL");
  return {rules,skipped};
}

const profiles = ["Research", "Adult"];
const names = ["Lan", "Google", "GitHub", "Scholar"];
const allowed = new Set(names.map(n =>
  "https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Shadowrocket/" + n + "/" + n + ".list"));
const sources = Object.fromEntries(profiles.map(n => [n, readFileSync(
  new URL("../SR_blacklist_" + n + ".conf", import.meta.url), "utf8")]));
const requested = [...new Set(Object.values(sources).flatMap(s =>
  [...s.matchAll(/^RULE-SET,([^,]+),/gm)].map(m => m[1].trim())))];
const upstream = Object.fromEntries(await Promise.all(requested.map(async url => {
  if (!allowed.has(url)) throw new Error("Unexpected upstream: " + url);
  const res = await fetch(url, {signal: AbortSignal.timeout(15000), redirect:"error"});
  if (!res.ok) throw new Error(res.status + " " + url);
  return [url, await res.text()];
})));
const results = profiles.map(n => [n, convert(sources[n], upstream)]);
for (const [n, {rules}] of results) for (const r of rules) for (const cidr of r.ip ?? []) {
  const [ip, prefix] = cidr.split("/");
  const v = isIP(ip), p = Number(prefix);
  if (!v || !Number.isInteger(p) || p < 0 || p > (v === 4 ? 32 : 128)) throw new Error("Invalid CIDR in " + n);
}
for (const [n, {rules, skipped}] of results) {
  writeFileSync(new URL(n + ".json", import.meta.url), JSON.stringify(rules, null, 2) + "\n");
  console.log(n + ": " + rules.length + " routing groups; skipped " + skipped.length + " USER-AGENT rules");
}
