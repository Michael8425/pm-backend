import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import pkg from 'pg';
import { z } from 'zod';

dotenv.config();
const { Pool } = pkg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const app = express();
app.use(helmet());
app.use(express.json());

// Restrict CORS if CORS_ORIGINS provided
const origins = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors(origins.length ? { origin: origins } : {}));

app.use(morgan('dev'));

// Health
app.get('/api/health', (_, res) => res.json({ ok: true }));

// Helper
const q = (text, params = []) => pool.query(text, params);

// ---------------- Projects
app.get('/api/projects', async (req, res) => {
  const { rows } = await q('SELECT * FROM projects ORDER BY updated_at DESC');
  res.json(rows);
});

app.post('/api/projects', async (req, res) => {
  const Schema = z.object({
    name: z.string().min(2),
    sponsor: z.string().optional(),
    manager: z.string().optional(),
    priority: z.string().optional(),
    required_date: z.string().optional()
  });
  const v = Schema.parse(req.body);
  const { rows } = await q(
    `INSERT INTO projects(name, sponsor, manager, priority, required_date)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [v.name, v.sponsor || null, v.manager || null, v.priority || null, v.required_date || null]
  );
  res.status(201).json(rows[0]);
});

app.patch('/api/projects/:id', async (req, res) => {
  const id = req.params.id;
  const fields = ['name','sponsor','manager','priority','required_date','status'];
  const updates = [];
  const values = [];
  fields.forEach(f => { if (f in req.body) { updates.push(`${f} = $${updates.length+1}`); values.push(req.body[f]); } });
  if (!updates.length) return res.status(400).json({ error: 'No fields' });
  values.push(id);
  const { rows } = await q(`UPDATE projects SET ${updates.join(', ')}, updated_at=now() WHERE id=$${values.length} RETURNING *`, values);
  res.json(rows[0]);
});

app.delete('/api/projects/:id', async (req,res)=>{
  await q('DELETE FROM projects WHERE id=$1', [req.params.id]);
  res.status(204).end();
});

// ---------------- Charter
app.get('/api/projects/:id/charter', async (req,res)=>{
  const { rows } = await q('SELECT * FROM project_charters WHERE project_id=$1', [req.params.id]);
  res.json(rows[0] || null);
});
app.put('/api/projects/:id/charter', async (req,res)=>{
  const id = req.params.id;
  const { business_need, product_description, goals, constraints, approvers, signed_off } = req.body;
  const { rows } = await q(
    `INSERT INTO project_charters(project_id,business_need,product_description,goals,constraints,approvers,signed_off)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (project_id) DO UPDATE SET
       business_need=EXCLUDED.business_need,
       product_description=EXCLUDED.product_description,
       goals=EXCLUDED.goals,
       constraints=EXCLUDED.constraints,
       approvers=EXCLUDED.approvers,
       signed_off=EXCLUDED.signed_off,
       updated_at=now()
     RETURNING *`,
    [id,business_need,product_description,goals,constraints,approvers,signed_off]
  );
  res.json(rows[0]);
});

// ---------------- Stakeholders
app.get('/api/projects/:id/stakeholders', async (req,res)=>{
  const { rows } = await q('SELECT * FROM stakeholders WHERE project_id=$1 ORDER BY created_at DESC', [req.params.id]);
  res.json(rows);
});
app.post('/api/projects/:id/stakeholders', async (req,res)=>{
  const id = req.params.id;
  const { name, role, influence, information_needs } = req.body;
  const { rows } = await q(
    `INSERT INTO stakeholders(project_id,name,role,influence,information_needs)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [id, name, role || null, influence || null, information_needs || null]
  );
  res.status(201).json(rows[0]);
});

// ---------------- Risks
app.get('/api/projects/:id/risks', async (req,res)=>{
  const { rows } = await q('SELECT * FROM risks WHERE project_id=$1 ORDER BY exposure DESC', [req.params.id]);
  res.json(rows);
});
app.post('/api/projects/:id/risks', async (req,res)=>{
  const id = req.params.id;
  const { title, probability, impact, trigger, mitigation, owner, status } = req.body;
  const { rows } = await q(
    `INSERT INTO risks(project_id,title,probability,impact,trigger,mitigation,owner,status)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [id, title, probability, impact, trigger, mitigation, owner, status || 'Open']
  );
  res.status(201).json(rows[0]);
});
app.patch('/api/risks/:riskId', async (req,res)=>{
  const rid = req.params.riskId;
  const fields = ['title','probability','impact','trigger','mitigation','owner','status'];
  const updates = []; const vals = [];
  fields.forEach(f => { if (f in req.body) { updates.push(`${f}=$${updates.length+1}`); vals.push(req.body[f]); } });
  vals.push(rid);
  const { rows } = await q(`UPDATE risks SET ${updates.join(', ')}, updated_at=now() WHERE id=$${vals.length} RETURNING *`, vals);
  res.json(rows[0]);
});

// ---------------- WBS
app.get('/api/projects/:id/wbs', async (req,res)=>{
  const { rows } = await q('SELECT * FROM wbs_items WHERE project_id=$1 ORDER BY sort_order ASC', [req.params.id]);
  res.json(rows);
});
app.post('/api/projects/:id/wbs', async (req,res)=>{
  const id = req.params.id;
  const { parent_id, title, deliverable, completion_criteria, sort_order } = req.body;
  const { rows } = await q(
    `INSERT INTO wbs_items(project_id,parent_id,title,deliverable,completion_criteria,sort_order)
     VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
    [id, parent_id || null, title, !!deliverable, completion_criteria || null, sort_order || 0]
  );
  res.status(201).json(rows[0]);
});

// ---------------- Tasks
app.get('/api/projects/:id/tasks', async (req,res)=>{
  const { rows } = await q('SELECT * FROM tasks WHERE project_id=$1 ORDER BY start_date NULLS FIRST', [req.params.id]);
  res.json(rows);
});
app.post('/api/projects/:id/tasks', async (req,res)=>{
  const id = req.params.id;
  const { wbs_id, assignee, effort_days, duration_days, start_date, end_date, predecessor_ids, status } = req.body;
  const { rows } = await q(
    `INSERT INTO tasks(project_id,wbs_id,assignee,effort_days,duration_days,start_date,end_date,predecessor_ids,status)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [id, wbs_id || null, assignee || null, effort_days || null, duration_days || null, start_date || null, end_date || null, predecessor_ids || null, status || 'Planned']
  );
  res.status(201).json(rows[0]);
});

// ---------------- Changes
app.get('/api/projects/:id/changes', async (req,res)=>{
  const { rows } = await q('SELECT * FROM changes WHERE project_id=$1 ORDER BY decided_at DESC NULLS LAST', [req.params.id]);
  res.json(rows);
});
app.post('/api/projects/:id/changes', async (req,res)=>{
  const id = req.params.id;
  const { title, description, requested_by, type, impact } = req.body;
  const { rows } = await q(
    `INSERT INTO changes(project_id,title,description,requested_by,type,impact)
     VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
    [id, title, description || null, requested_by || null, type || null, impact || null]
  );
  res.status(201).json(rows[0]);
});

// ---------------- Meetings
app.get('/api/projects/:id/meetings', async (req,res)=>{
  const { rows } = await q('SELECT * FROM meetings WHERE project_id=$1 ORDER BY scheduled_at DESC', [req.params.id]);
  res.json(rows);
});
app.post('/api/projects/:id/meetings', async (req,res)=>{
  const id = req.params.id;
  const { type, agenda, scheduled_at, duration_mins, attendees } = req.body;
  const { rows } = await q(
    `INSERT INTO meetings(project_id,type,agenda,scheduled_at,duration_mins,attendees)
     VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
    [id, type || null, agenda || null, scheduled_at || null, duration_mins || null, attendees || null]
  );
  res.status(201).json(rows[0]);
});

// ---------------- Lessons
app.get('/api/projects/:id/lessons', async (req,res)=>{
  const { rows } = await q('SELECT * FROM lessons WHERE project_id=$1 ORDER BY created_at DESC', [req.params.id]);
  res.json(rows);
});
app.post('/api/projects/:id/lessons', async (req,res)=>{
  const id = req.params.id;
  const { category, went_well, improve, actions } = req.body;
  const { rows } = await q(
    `INSERT INTO lessons(project_id,category,went_well,improve,actions)
     VALUES($1,$2,$3,$4,$5) RETURNING *`,
    [id, category || null, went_well || null, improve || null, actions || null]
  );
  res.status(201).json(rows[0]);
});

// Start server
const port = process.env.PORT || 5174;
app.listen(port, () => console.log(`API running on :${port}`));
