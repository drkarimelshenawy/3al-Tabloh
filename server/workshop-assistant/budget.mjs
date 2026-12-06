import {DurableObject} from 'cloudflare:workers';
import {BudgetStore} from './budget-store.mjs';

export class Budget extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.store=new BudgetStore(ctx.storage)}
 reserveRequest(user){return this.store.reserveRequest(user)}
 reserveProvider(name){return this.store.reserveProvider(name)}
 cooldown(name,seconds){return this.store.cooldown(name,seconds)}
}
