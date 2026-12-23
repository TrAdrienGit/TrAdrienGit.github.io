// The line of app.js that does the work, for each kind of route.
import type { Route } from './api';

export function code(route: Route) {
  if (route.action === 'collections') return 'await mongoose.connection.db.listCollections().toArray()';
  const model = route.kind === 'member' ? 'Member' : 'Project';
  switch (route.action) {
    case 'list': return `await ${model}.find()`;
    case 'get': return `await ${model}.findOne({ id: req.params.id })`;
    case 'create': return `await new ${model}({ id: req.body.id, … }).save()`;
    case 'update': return `await ${model}.findOneAndUpdate({ id: req.params.id }, { …req.body }, { new: true, runValidators: true })`;
    default: return `await ${model}.findOneAndDelete({ id: req.params.id })`;
  }
}
