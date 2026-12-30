export const css = `
.ta {--accent:#0f766e;--soft:#0d948810;--line:color-mix(in srgb,currentColor 13%,transparent);--dim:color-mix(in srgb,currentColor 68%,transparent);color:inherit;font-size:13px;line-height:1.45;min-width:0;text-align:left;}
.dark .ta,[data-theme=dark] .ta {--accent:#5eead4;--soft:#2dd4bf18}
.ta *{box-sizing:border-box}
.ta button,.ta select {cursor:pointer}
.ta button:disabled {opacity:.48;cursor:default}
.ta button,.ta input,.ta textarea,.ta select {font:inherit;color:inherit}
.ta select,.ta input,.ta textarea {background:transparent;min-width:0;border:1px solid var(--line);border-radius:9px;padding:7px 10px;}
.ta option{color:CanvasText;background:Canvas}
.ta textarea {resize:vertical;width:100%;line-height:1.55}
.ta button:focus-visible,.ta select:focus,.ta textarea:focus,.ta input:focus{outline:2px solid var(--accent);outline-offset:1px}
.ta .btn,.ta .primary,.ta .remove {display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 12px;border-radius:9px;font-weight:550;min-height:33px;white-space:nowrap}
.ta .btn {border:1px solid var(--line)}
.ta .btn:hover,.ta .remove:hover{background:var(--soft)}
.ta .primary{background:#08746a;color:white}
.ta .primary:hover{background:#06645b}
.ta .remove{color:var(--dim);padding:5px 8px;font-size:12px}
.ta .remove:hover{color:#dc5656}
.ta .row{display:flex;align-items:center;gap:10px;justify-content:space-between;min-width:0}
.ta .col{display:flex;flex-direction:column;gap:12px;min-width:0}
.ta .muted{color:var(--dim);font-size:12px}
.ta .heading{font-size:15px;font-weight:650;letter-spacing:-.02em}
.ta .box{border-radius:13px;border:1px solid var(--line);padding:13px}
.ta .transcript{font-size:15px;line-height:1.55;min-height:96px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:185px;overflow:auto}
.ta .tag{color:var(--accent);background:var(--soft);padding:3px 8px;border-radius:6px;font-size:12px;font-weight:550}
.ta .rule{border-top:1px solid var(--line);padding-top:12px}
.ta .error{color:inherit;border-left:3px solid #db6254;padding:6px 10px;background:#db625411}
.ta .control select{max-width:62%;text-overflow:ellipsis}
.ta .list{overflow:auto;max-height:220px;overscroll-behavior:contain}
.ta .item{padding:6px 2px;min-height:45px;border-bottom:1px solid var(--line)}
.ta .item:last-child{border:none}
.ta .pop{padding:15px;overflow:auto;max-height:min(70dvh,620px);overscroll-behavior:contain}
.ta .pop>*{flex-shrink:0}
.ta-dialog{position:fixed;inset:calc(var(--ta-top,0px) + var(--ta-height,100dvh) / 2) 0 auto;transform:translateY(-50%);margin:0 auto;padding:0;width:min(460px,calc(100% - 20px));max-width:none;max-height:none;background:var(--popover,Canvas);color:var(--popover-foreground,CanvasText);border:1px solid color-mix(in srgb,currentColor 15%,transparent);border-radius:18px;box-shadow:0 12px 50px #0003;overflow:hidden}
.ta-dialog::backdrop{background:rgb(0 0 0 / 45%)}
.ta-dialog .ta .pop{max-height:calc(var(--ta-height,100dvh) - 24px);padding:14px}
.ta-dialog .ta :is(select,input,textarea){font-size:16px}
.ta-dialog .ta :is(button,select,input){min-height:40px}
.ta-dialog .ta summary{padding:10px 0}
.ta .mark{color:var(--accent);display:inline-flex;align-items:center;gap:7px}
.ta .meter{display:flex;gap:3px;align-items:center;justify-content:center;height:35px;overflow:hidden}
.ta .meter i{flex:1;max-width:5px;border-radius:4px;background:var(--accent);opacity:.85}
.ta .label{font-size:12px;font-weight:550;color:var(--dim)}
.ta summary{cursor:pointer;font-weight:500}
.ta .mode{font-size:12px;border:0;max-width:58%;padding:5px;background:var(--soft);color:var(--accent)}
.ta .timer{font-variant-numeric:tabular-nums;font-weight:550}
.ta .start{padding:9px 18px}
@media(max-width:400px){.ta .pop{padding:10px}.ta .row{gap:6px}.ta .box{padding:9px}.ta .control select{padding:6px 4px}}
`;
