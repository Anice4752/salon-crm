/* Shared local SVG symbols; accessible names belong on the surrounding control. */
(() => {
  const names=new Set(['phone','arrow-up-right','arrow-right','arrow-left','arrow-up','arrow-down','close','check','plus','chevron-down','sparkle','scissors','flower','heart','user','mail','home','shield','circle','wave','diamond','sun']);
  function create(name){
    if(!names.has(name)) throw new Error('Unknown UI icon');
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
    svg.setAttribute('class','ui-icon');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');use.setAttribute('href','assets/ui-icons.svg#'+name);svg.append(use);return svg;
  }
  window.MY88Icons=Object.freeze({create});
})();
