import { readTransaction,readGraphs } from '../map/store.js';import { aggregate } from '../progress/service.js';
export const get=()=>readTransaction(async t=>aggregate(await readGraphs(t)));
