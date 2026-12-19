import { z } from 'zod';
export const id=z.number().int().positive().max(4294967295);
export const params=z.object({id:z.coerce.number().int().positive().max(4294967295)}).strict();
export const noQuery=z.object({}).strict();
const name=z.string().trim().min(1).max(150);
const text=z.string().max(65535).nullable();
const position=z.number().int().min(-2147483648).max(2147483647);
const xy=z.number().finite();const status=z.enum(['NOT_STARTED','IN_PROGRESS','COMPLETED','ON_HOLD']);
const roadType=z.enum(['MAIN','SIDE']), requirementType=z.enum(['REQUIRED','OPTIONAL']);
const afterMilestoneId=id.nullable();
const strict=x=>z.object(x).strict();
const patch=x=>strict(x).partial().refine(x=>Object.keys(x).length>0,'Provide at least one field');
const journeyFields={name,description:text,icon:z.enum(['map','server','code','database','network','blocks','book-open','brain','globe','terminal','cpu','layers','graduation-cap','lightbulb','rocket','calculator','folder','book']),color:z.enum(['#9299A3','#2BA77E','#C5A05D','#638DC4','#A599CF','#CB7777'])};
const title=z.string().trim().max(255),url=z.string().trim().min(1).max(2048);
export const schema={
 journeyCreate:strict({...journeyFields,description:text.optional(),icon:journeyFields.icon.optional(),color:journeyFields.color.optional()}),
 journeyPatch:patch(journeyFields),mainPatch:strict({name}),
 sideCreate:strict({name,requirementType,x:xy,y:xy}),sidePatch:patch({requirementType,destinationMilestoneId:id.nullable()}),
 sideReparent:strict({originMilestoneId:id,offsetX:xy,offsetY:xy}),
 milestoneCreate:strict({name,description:text.optional(),roadType,roadId:id,afterMilestoneId:afterMilestoneId.optional(),x:xy,y:xy}),
 milestonePatch:patch({name,description:text,notes:text,status,x:xy,y:xy}),
 reorder:strict({afterMilestoneId,x:xy.optional(),y:xy.optional()}),
 move:strict({roadType,roadId:id,afterMilestoneId,x:xy,y:xy}),
 smartDelete:strict({branches:z.array(z.discriminatedUnion('action',[strict({sideRoadId:id,action:z.literal('DELETE')}),strict({sideRoadId:id,action:z.literal('REATTACH'),newOriginMilestoneId:id})]))}),
 resourceCreate:strict({title:title.optional(),url}),resourcePatch:patch({title,url}),
 resourceOrder:strict({resourceIds:z.array(id)})
};
const snapshotResource=strict({id,milestoneId:id,title:title.min(1),url,position:position.min(1)});
const snapshotMilestone=strict({id,roadType,roadId:id,name,status,isRoot:z.boolean(),position,x:xy,y:xy,description:text,notes:text,resources:z.array(snapshotResource)});
export const restoreSchema=strict({expectedStateHash:z.string().regex(/^[a-f0-9]{64}$/),snapshot:strict({mainRoad:strict({id,name}),sideRoads:z.array(strict({id,originMilestoneId:id,destinationMilestoneId:id.nullable(),requirementType})),milestones:z.array(snapshotMilestone)})});
