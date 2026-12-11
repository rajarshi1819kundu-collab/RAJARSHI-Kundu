import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface AnnouncerRequestBody {
  wave?: number;
  kills?: number;
  accuracy?: number;
  damageTaken?: number;
  maxCombo?: number;
  character?: string;
  bossDefeated?: boolean;
  mode?: string;
}

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/announcer', async (req, res) => {
    const body = (req.body || {}) as AnnouncerRequestBody;
    const wave = Math.max(1, Math.min(999, Math.round(Number(body.wave) || 1)));
    const kills = Math.max(0, Math.min(99999, Math.round(Number(body.kills) || 0)));
    const accuracy = Math.max(0, Math.min(100, Math.round(Number(body.accuracy) || 0)));
    const damageTaken = Math.max(0, Math.min(99999, Math.round(Number(body.damageTaken) || 0)));
    const maxCombo = Math.max(1, Math.min(999, Math.round(Number(body.maxCombo) || 1)));
    const character = typeof body.character === 'string' ? body.character.slice(0, 24) : 'Pilot';
    const bossDefeated = Boolean(body.bossDefeated);
    const mode = body.mode === 'daily' ? 'Daily Challenge' : 'Standard Arena';

    if (!ai) {
      res.status(503).json({ error: 'Announcer AI key not configured' });
      return;
    }

    try {
      const prompt = [
        `Wave ${wave} cleared in ${mode} by pilot ${character}.`,
        `Stats this run: ${kills} kills, ${accuracy}% accuracy, ${damageTaken} damage taken this wave, best combo x${maxCombo}.`,
        bossDefeated ? 'They just destroyed a sector boss!' : '',
        'Deliver one punchy, witty cyberpunk arena announcer line reacting directly to these stats.',
      ]
        .filter(Boolean)
        .join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are HEX, the sharp-tongued neon cyberpunk arena announcer for NEON SIEGE. ' +
            'Respond with a SINGLE punchy sentence (10 to 20 words max). ' +
            'Be witty, high-energy, and reference the specific stats provided. ' +
            'No quotes around the line, no emojis, no markdown, no hashtags.',
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const line = (response.text || '').replace(/^["'\s]+|["'\s]+$/g, '').trim();
      if (!line) {
        res.status(502).json({ error: 'Empty announcer response' });
        return;
      }

      res.json({ line, source: 'gemini' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Announcer request failed';
      res.status(502).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEON SIEGE server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
