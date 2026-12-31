/*
 * drawing-dwg.mjs: a DWG, AutoCAD's own format, turned into a DXF for drawing-dxf.js to read.
 *
 * A worker, started by drawing.js, because LibreDWG can take seconds over a large drawing and
 * would hold the page still meanwhile. It is started for one file and ended after it, which also
 * gives back all the memory the library took. The file and the DXF stay in that memory: the
 * library's file system is one of its own and touches nothing on the phone.
 */
import createLibreDwg from "./lib/libredwg/libredwg-web.mjs";

self.onmessage = function (event) {
  var quiet = function () {};
  createLibreDwg({ print: quiet, printErr: quiet }).then(function (dwg) {
    dwg.FS.writeFile("in.dwg", new Uint8Array(event.data));
    // The answer adds up warnings as well as failures, so what was written says whether it worked
    dwg.dwg_write_dxf("in.dwg", "out.dxf");
    var made = dwg.FS.analyzePath("out.dxf").exists ? dwg.FS.readFile("out.dxf") : null;
    if (!made || !made.length) throw new Error("nothing written");
    var dxf = made.slice();
    self.postMessage({ dxf: dxf }, [dxf.buffer]);
  }).catch(function (e) {
    self.postMessage({ failed: String((e && e.message) || e) });
  });
};
