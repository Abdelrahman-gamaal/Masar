import sequelize from '../../database/connection.js';
import { Journey,MainRoad,User } from '../../database/associations.js';
import { readTransaction,readMap,readGraphs,lockJourney,persist } from '../map/store.js';
import { summary,fail } from '../progress/service.js';
export const list=()=>readTransaction(async t=>(await readGraphs(t)).map(summary));
export const detail= id=>readTransaction(async t=>{const g=await readMap(t,id);return {...summary(g),...g.dates}});
export const create= b=>sequelize.transaction(async t=>{
  if(!await User.findByPk(1,{transaction:t}))fail('DATABASE_UNAVAILABLE','Default user has not been seeded',503);
  const j=await Journey.create({userId:1,...b},{transaction:t});
  await MainRoad.create({journeyId:j.id,name:'Main Road'},{transaction:t});
  const g=await readMap(t,j.id);return {...summary(g),mainRoad:g.mainRoad};
});
export const edit=(id,b)=>sequelize.transaction(async t=>{const j=await lockJourney(t,id);await j.update(b,{transaction:t});return summary(await readMap(t,id))});
export const remove=id=>sequelize.transaction(async t=>{
 const j=await lockJourney(t,id),g=await readMap(t,id),empty={...g,sideRoads:[],milestones:[]};
 await persist(t,g,empty);await MainRoad.destroy({where:{id:g.mainRoad.id},transaction:t});await j.destroy({transaction:t});
});
