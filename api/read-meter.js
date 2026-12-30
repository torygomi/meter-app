import { GoogleGenAI, Type } from '@google/genai'

const MODEL = 'gemini-3.5-flash-lite'
const METER_TYPES = ['난방', '온수', '냉수', '전기']
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BASE64_LENGTH = 5 * 1024 * 1024

const buildPrompt = (meterType) => `이 사진은 아파트 ${meterType} 계량기입니다. 사진이 가로, 세로, 또는 약간 기울어져 있어도 숫자가 바르게 보이도록 읽은 뒤 누적 사용량 표시창의 현재 지침을 읽으세요.
- 정수부만 읽으세요. 소수점 아래 숫자와, 소수 자리를 나타내는 빨간색 숫자나 빨간 테두리 안의 숫자는 제외하세요.
- 앞자리의 0도 보이는 그대로 포함하세요.
- 기물번호(일련번호), 제조연월, 유량 규격, 온도 등 지침이 아닌 숫자는 무시하세요.
- 숫자가 가려지거나 흐려서 한 자리라도 확신할 수 없으면 추측하지 말고 reading을 빈 문자열로 두세요.`

function sendJson(res, status, data, extraHeaders = {}) {
  if (res && typeof res.status === 'function' && typeof res.json === 'function') {
    Object.entries(extraHeaders).forEach(([k, v]) => res.setHeader(k, v))
    return res.status(status).json(data)
  }
  return Response.json(data, { status, headers: extraHeaders })
}

async function readBody(req) {
  if (typeof req.json === 'function') {
    return await req.json().catch(() => null)
  }
  if (req.body && typeof req.body === 'object') {
    return req.body
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body)
    } catch {
      return null
    }
  }
  return await new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || 'null'))
      } catch {
        resolve(null)
      }
    })
    req.on('error', () => resolve(null))
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'POST 요청만 지원합니다.' }, { Allow: 'POST' })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return sendJson(res, 500, { error: 'GEMINI_API_KEY 환경변수가 설정되지 않았습니다.' })
  }

  const body = await readBody(req)
  const { imageBase64, mimeType, meterType } = body ?? {}

  if (typeof imageBase64 !== 'string' || !imageBase64) {
    return sendJson(res, 400, { error: '사진 데이터가 없습니다.' })
  }
  if (imageBase64.length > MAX_BASE64_LENGTH) {
    return sendJson(res, 413, { error: '사진 용량이 너무 큽니다.' })
  }
  if (!IMAGE_TYPES.includes(mimeType) || !METER_TYPES.includes(meterType)) {
    return sendJson(res, 400, { error: '사진 형식 또는 계량기 종류가 올바르지 않습니다.' })
  }

  try {
    const ai = new GoogleGenAI({ apiKey })
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: 'user',
          parts: [{ inlineData: { mimeType, data: imageBase64 } }, { text: buildPrompt(meterType) }],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reading: { type: Type.STRING, description: '지침의 정수부 숫자. 읽을 수 없으면 빈 문자열' },
          },
          required: ['reading'],
        },
      },
    })

    let parsed = {}
    try {
      parsed = JSON.parse(response?.text || '{}')
    } catch {
      parsed = {}
    }

    const digits = String(parsed?.reading ?? '').split('.')[0].replace(/\D/g, '')
    return sendJson(res, 200, { reading: digits })
  } catch (error) {
    console.error('계량기 인식 실패:', error)
    const msg = error?.message || '알 수 없는 오류'
    const isQuota = error?.status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(msg)
    return sendJson(
      res,
      isQuota ? 429 : 502,
      {
        error: isQuota ? '요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.' : 'AI 인식에 실패했습니다.',
        detail: msg,
      }
    )
  }
}
