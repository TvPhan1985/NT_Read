/*
 * Takes `new Function` out of libredwg-web's glue, which the viewer pages' policy forbids
 * (ViewerPolicy.kt). Emscripten builds each binding's wrapper from text; these do the same work
 * as plain closures. Stops if upstream's code has moved, rather than ship it unpatched.
 *
 *   node scripts/patch-libredwg.mjs <libredwg-web.js> <out.mjs>
 */
import fs from "node:fs";

const [, , from, to] = process.argv;
let source = fs.readFileSync(from, "utf8");

function swap(start, end, replacement) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a);
  if (a < 0 || b < 0 || source.indexOf(start, a + 1) >= 0) {
    throw new Error("libredwg-web has changed, look again at: " + start);
  }
  source = source.slice(0, a) + replacement + source.slice(b);
}

swap("function createJsInvoker(", "function craftInvokerFunction(",
  "function createJsInvoker(argTypes,isClassMethodFunc,returns,isAsync){" +
  "var needsStack=usesDestructorStack(argTypes);var argCount=argTypes.length-2;var first=isClassMethodFunc?1:2;" +
  "return function(humanName,throwBindingError,invoker,fn,runDestructors,fromRetWire,toClassParamWire,...rest){" +
  "return function(...args){var destructors=needsStack?[]:null;var wired=[];" +
  "if(isClassMethodFunc)wired.push(toClassParamWire(destructors,this));" +
  "for(var i=0;i<argCount;++i)wired.push(rest[i](destructors,args[i]));" +
  "var rv=invoker(fn,...wired);" +
  "if(needsStack){runDestructors(destructors)}else{var d=argCount;" +
  "for(var j=first;j<argTypes.length;++j){if(argTypes[j].destructorFunction!==null)rest[d++](wired[j-first])}}" +
  "if(returns)return fromRetWire(rv)}}}");

swap("var captures={toValue:Emval.toValue};", "var functionName=`methodCaller<",
  "var invokerFunction=function(handle,methodName,destructorsRef,args){" +
  "var values=argFromPtr.map((read,i)=>read(args+i*GenericWireTypeSize));var result;" +
  "switch(kind){case 0:result=Emval.toValue(handle)(...values);break;" +
  "case 2:result=new(Emval.toValue(handle))(...values);break;" +
  "case 3:result=values[values.length-1];break;" +
  "case 1:result=Emval.toValue(handle)[getStringOrSymbol(methodName)](...values);break}" +
  "if(!retType.isVoid)return emval_returnValue(toReturnWire,destructorsRef,result)};");

if (/new Function|\beval\(/.test(source)) throw new Error("libredwg-web still builds code from text");
fs.writeFileSync(to, source);
