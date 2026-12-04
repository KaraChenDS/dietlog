export function githubMock() {
  return { files:new Map(), deny:0, conflict:false, conflictSeen:false, remoteDay:null,
    handle(request) {
      const key = new URL(request.url).pathname;
      if (this.deny) return { status:this.deny, body:{ message:'test denial' } };
      const current = this.files.get(key);
      if (request.method === 'GET') return current ? { status:200, body:current } : { status:404, body:{ message:'Not Found' } };
      if (request.method !== 'PUT') return { status:405, body:{} };
      const input = JSON.parse(request.postData);
      if (this.conflict) {
        this.conflict = false; this.conflictSeen = true;
        const data = current ? JSON.parse(Buffer.from(current.content, 'base64').toString()) : { days:[] };
        data.days.push(this.remoteDay);
        this.files.set(key, { sha:crypto.randomUUID(), content:Buffer.from(JSON.stringify(data)).toString('base64') });
        return { status:409, body:{ message:'sha conflict' } };
      }
      if ((current?.sha || null) !== (input.sha || null)) return { status:409, body:{} };
      const file = { sha:crypto.randomUUID(), content:input.content };
      this.files.set(key, file);
      return { status:200, body:{ content:{ sha:file.sha } } };
    },
    data() { const file = [...this.files.values()][0]; return file ? JSON.parse(Buffer.from(file.content, 'base64').toString()) : null; }
  };
}
export const aiMeal = { items:[{ name:'西兰花', grams:150, kcal:999, protein:4, carbs:7, fat:1, sodium:20, fiber:3, confidence:0.9 }] };
