// SPDX-License-Identifier: Apache-2.0
// BlackSector original. Flush projectors and light only, with no collision or
// game logic. Each independently animated layer takes one draw, even in Classic.
import * as T from "../../vendor/three/build/three.module.min.js";
import {NODE_RANGE, HOLD_RANGE, EXIT_RANGE} from "../game/shift.js";

const TAU = 2 * Math.PI;
const GOLD = 0xffa922, MINT = 0x3dffb5, ICE = 0x68cfff;
const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];

// Sweep a radial cross section. Vertex shading lets bands, chamfers, tick
// marks and the soft fringes of the hologram share the same buffer.
function layer(parent, material, draw) {
  const xyz = [], colors = [];
  function quad(a, b, c, d, inner = 1, outer = inner) {
    xyz.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (const shade of [inner, outer, outer, inner, outer, inner]) {
      colors.push(shade, shade, shade);
    }
  }
  function arc(r, R, y, intensity, n = 48, start = 0, span = TAU, Y = y, end = intensity) {
    for (let i = 0; i < n; i++) {
      const a = start + span * i / n, b = start + span * (i + 1) / n;
      quad(polar(a, r, y), polar(a, R, Y), polar(b, R, Y), polar(b, r, y), intensity, end);
    }
  }
  draw(arc, quad);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  if (material.isMeshStandardMaterial) geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

function hologram() {
  return new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
    side: T.DoubleSide, forceSinglePass: true, blending: T.AdditiveBlending
  });
}

// The access key, coolant, antenna and overload marks are distinct by shape.
// All strokes occupy the local XY plane. +Z turns toward the player's position.
function glyph(parent, shape) {
  return layer(parent, hologram(), (_, quad) => {
    function line(x, y, u, v, w = .04, light = 2) {
      const k = w / (2 * Math.hypot(u - x, v - y)), dx = (y - v) * k, dy = (u - x) * k;
      quad([x-dx,y-dy,0], [u-dx,v-dy,0], [u+dx,v+dy,0], [x+dx,y+dy,0], light);
    }
    const path = (...points) => {
      for (let i = 1; i < points.length; i++) line(...points[i - 1], ...points[i]);
    };
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        line(.34*i, 0, .24*i, .1*j, .018, 1);
        line(0, .34*j, .1*i, .24*j, .018, 1);
      }
    }
    switch (shape) {
      case 0:
        path([-.06,.06], [-.13,.13], [-.2,.06], [-.13,-.01], [-.06,.06], [.18,.06]);
        for (const x of [.1,.17]) line(x,.06,x,-.035);
        break;
      case 1:
        for (let i = 0; i < 6; i++) {
          const a = i*TAU/6, x = Math.sin(a), y = Math.cos(a);
          line(0,0,x*.2,y*.2,.029);
          for (const side of [-.048,.048]) line(.1*x,.1*y,.14*x+side*y,.14*y-side*x,.021);
        }
        break;
      case 2:
        line(0,-.17,0,.075);
        for (const h of [-.07,.06]) path([-.14,h], [0,h+.12], [.14,h]);
        break;
      case 4:
        path([.055,.2], [-.105,-.015], [.105,.015], [-.055,-.2]);
        break;
      case "locked":
        path([-.065,0], [-.065,.09], [0,.14], [.065,.09], [.065,0]);
        path([-.12,-.1], [-.12,0], [.12,0], [.12,-.1], [-.12,-.1]);
        break;
      case "open":
        for (const h of [.13,0]) path([-.15,h], [0,h-.13], [.15,h]);
        break;
    }
  });
}

function projector(position, deck, exit) {
  const root = new T.Group();
  root.position.set(position[0], 0, position[1]);
  const scale = exit ? .93 : .44;
  const base = layer(root, new T.MeshStandardMaterial({
    vertexColors: true, color: 0x9cacb9, metalness: .65, roughness: .33
  }), arc => {
    arc(.001,.94,.032,.16,24);
    arc(.94,1,.032,.9,24,0,TAU,.002,.22);
    arc(.26,.38,.052,.86,24);
    arc(.38,.41,.052,.4,24,0,TAU,.033);
    for (let i = 0; i < 12; i++) {
      const a = TAU*i/12;
      arc(.48,.83,.045,i%3 === 0 ? .94 : .43,4,a+.02,.48);
      arc(.83,.88,.045,.9,4,a+.02,.48,.033,.2);
      for (let j = 0; j < 3; j++) arc(.56,.76,.046,.07,1,a+.12+j*.1,.057);
    }
  });
  base.scale.set(scale,1,scale);

  const lens = layer(root, new T.MeshBasicMaterial({vertexColors:true}), arc => {
    arc(.001,.1,.055,2,16);
    arc(.1,.22,.055,1.2,24,0,TAU,.054,.3);
    arc(.32,.35,.053,1.3,24);
    for (let i = 0; i < 12; i++) arc(.87,.92,.038,1.7,3,TAU*i/12+.04,.44);
  });
  lens.scale.copy(base.scale);

  const edge = layer(root, hologram(), arc => {
    arc(.974,1,.009,1.3,72);
    arc(.882,.974,.008,0,72,0,TAU,.008,.52);
    for (let i = 0; i < 48; i++) arc(i%6 === 0 ? .84 : .91,.954,.01,1.5,1,TAU*i/48,.022);
  });
  const beam = layer(root, hologram(), arc => {
    arc(.065,.38,.057,.42,24,0,TAU,.98,0);
    for (let i = 0; i < 12; i++) arc(.08,.32,.059,1,1,i*TAU/12,.065,.76,0);
    for (let i = 0; i < 3; i++) {
      const a = i * TAU/3;
      arc(.245,.285,.58,1,10,a,1.6);
      arc(.292,.315,1.38,1.1,10,a+.5,1.6,1.401,.58);
      arc(.355,.37,.66,.74,4,a,1);
    }
  });
  const symbol = glyph(root, exit ? "locked" : deck);
  const descent = exit ? glyph(root, "open") : null;
  if (descent) descent.visible = false;
  const progress = !exit && deck === 2
    ? layer(root, hologram(), arc => arc(.49,.55,.015,2,96)) : null;
  return {root, lens, edge, beam, symbol, descent, progress};
}

export class ShiftBeacons {
  constructor(scene, level) {
    this.items = [];
    for (const node of level.nodes) {
      this.items.push({...projector(node.position, level.deck, false), id:node.id});
    }
    this.items.push(projector(level.exit, level.deck, true));
    for (const item of this.items) scene.add(item.root);
  }

  update({tick, mission, player}) {
    const t = tick / 60;
    for (const {root,id,lens,edge,beam,symbol,descent,progress} of this.items) {
      const done = !descent && mission.nodes.find(node => node.id === id).active;
      const color = descent ? (mission.ready ? MINT : ICE) : done ? MINT : GOLD;
      const radius = descent ? EXIT_RANGE : progress && mission.linking ? HOLD_RANGE : NODE_RANGE;
      lens.material.color.set(color).multiplyScalar(done ? .55 : 1.4);
      edge.scale.set(radius,1,radius);
      edge.material.color.set(color);
      edge.material.opacity = done ? .23 : .8 + .16 * Math.sin(3*t);
      beam.visible = !done;
      beam.material.color.set(color);
      beam.rotation.y = 1.3*t;
      symbol.visible = !done && !(descent && mission.ready);
      if (descent) descent.visible = mission.ready;
      const icon = descent?.visible ? descent : symbol;
      const dx = player.position[0]-root.position.x, dz = player.position[2]-root.position.z;
      icon.rotation.y = Math.atan2(dx,dz);
      icon.position.y = 1 + .04 * Math.sin(2.7*t);
      icon.material.color.set(color);
      // Let the player look through the projection when standing over it.
      const fade = Math.min(1, Math.hypot(dx,dz)/.75);
      icon.material.opacity = fade;
      beam.material.opacity = fade;
      if (progress) {
        progress.visible = mission.linking && !done;
        progress.geometry.setDrawRange(0, 6*Math.round(96*mission.progress));
        progress.material.color.set(MINT);
      }
    }
  }

  dispose() {
    for (const {root} of this.items) {
      root.removeFromParent();
      for (const mesh of root.children) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    this.items.length = 0;
  }
}
