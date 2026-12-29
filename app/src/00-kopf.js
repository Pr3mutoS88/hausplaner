// Hausplaner 3D – Oberfläche, 3D-Modell, Schnitt und Importe
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toDxf, toSvg, bounds, chooseScale, offset, medLayer, LAYERS } from './export.js';
import { objArea, KINDS, GROUPS, SURFACES, FENCES, GATES, CONN_N, floorY, isBuilding, newObject, newFence, o2w, w2o, corners, aabb, inside, edgePoint, houseRect, roofG, roofRise, objRoof, fenceSegs, fenceLength, fenceHit, routeAround, pathLen, siteChecks, quantities, cutInterval, pondDepth } from './aussen.js';
import { PLANTS, PLANT_TYPES, plantSize, SWITCHING, pondCalc } from './garten.js';
import { STANDARDS, GENS, EMIT, roomLoad, radiatorLen, energyBalance, PRICE_E } from './energie.js';
import { IfcFile, str as ifcStr, real } from './ifc.js';
import { EN } from './sprache-en.js';
import { WALLMAT, FLOORMAT, STYLES, SHADES, RAL, NCS, FURN_CATS, finishQty, FACADE, SOCKEL, ROOFMAT, WINCOL } from './einrichtung.js';
import { stairSteps, LIB, LIBGROUPS, isWallEl, isWallMount, newItem, itemBox, frontDir, roomAt, OPKINDS, newOp, dinSuggest, DIN_NOTE, circuits, itemChecks, stairCalc, PRICES, priceOf, costs, RUNOFF, rainCalc, sunPos, deTime, sunVec, compass, pvRoof, pvFactor, MODULE, terrainY, excavation, refMeasure, polyLen } from './ausbau.js';

const NATIVE = window.native || null;
const APP_VERSION = '2.6.0';
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 2) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const sg = n => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

