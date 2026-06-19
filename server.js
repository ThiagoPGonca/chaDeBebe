require('dotenv').config();
const express = require('express');
const { MongoClient } = require('mongodb');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const MONGO_URI   = process.env.MONGO_URI;
const PORT        = process.env.PORT || 3000;
const DB_NAME     = 'cha_de_bebe';
const COLLECTION  = 'items';

let db;

async function connect() {
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  db = client.db(DB_NAME);
  console.log('Conectado ao MongoDB');
}

// Serve a lista de desejos diretamente na raiz
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'lista-de-desejos.html'));
});

// GET items, com paginação opcional via ?page=&limit=
app.get('/api/items', async (req, res) => {
  try {
    const page  = Math.max(parseInt(req.query.page, 10)  || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 0, 0); // 0 = sem paginação

    const collection = db.collection(COLLECTION);
    const total = await collection.countDocuments();

    let query = collection.find({});
    if (limit > 0) {
      query = query.skip((page - 1) * limit).limit(limit);
    }
    const items = await query.toArray();

    res.json({
      items,
      total,
      page: limit > 0 ? page : 1,
      limit: limit || total,
      totalPages: limit > 0 ? Math.max(Math.ceil(total / limit), 1) : 1,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH item quantities
app.patch('/api/items/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { wishedQuantity, boughtQuantity } = req.body;
    const update = {};
    if (wishedQuantity !== undefined) update.wishedQuantity = wishedQuantity;
    if (boughtQuantity !== undefined) update.boughtQuantity = boughtQuantity;
    const result = await db.collection(COLLECTION).updateOne({ _id: id }, { $set: update });
    if (result.matchedCount === 0) return res.status(404).json({ error: 'Item não encontrado' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

connect()
  .then(() => app.listen(PORT, () => console.log(`Servidor rodando em http://localhost:${PORT}`)))
  .catch(err => { console.error('Erro ao conectar ao MongoDB:', err); process.exit(1); });
