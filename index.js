const express = require('express')
const axios = require('axios')
const cors = require('cors')

const app = express()

// 中间件
app.use(cors())
app.use(express.json())

// API配置
const API_CONFIG = {
  // 抖音解析API
  douyin: {
    url: 'https://api.suyanw.com/api/dy',
    params: (url) => ({ url })
  },
  // 快手解析API
  kuaishou: {
    url: 'https://api.suyanw.com/api/ks',
    params: (url) => ({ url })
  }
}

// 健康检查
app.get('/', (req, res) => {
  res.json({
    code: 0,
    message: '服务运行正常',
    data: {
      version: '1.0.0',
      time: new Date().toISOString()
    }
  })
})

// 解析视频
app.get('/api/parse', async (req, res) => {
  const { url } = req.query

  if (!url) {
    return res.status(400).json({
      code: -1,
      message: '请提供视频链接',
      data: null
    })
  }

  try {
    // 检测平台
    const platform = detectPlatform(url)
    
    if (!platform) {
      return res.status(400).json({
        code: -1,
        message: '不支持的平台，目前仅支持抖音和快手',
        data: null
      })
    }

    console.log(`开始解析${platform}视频:`, url)

    // 调用对应平台的API
    const apiConfig = API_CONFIG[platform]
    const response = await axios.get(apiConfig.url, {
      params: apiConfig.params(url),
      timeout: 30000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    })

    const data = response.data

    if (data.code === 200 || data.code === 0) {
      res.json({
        code: 0,
        message: '解析成功',
        data: {
          title: data.data?.title || '无标题',
          author: data.data?.author || '',
          video_url: data.data?.video_url || data.data?.videoUrl,
          cover_url: data.data?.cover_url || data.data?.coverUrl,
          platform: platform === 'douyin' ? '抖音' : '快手'
        }
      })
    } else {
      res.json({
        code: -1,
        message: data.message || '解析失败',
        data: null
      })
    }
  } catch (error) {
    console.error('解析失败:', error.message)
    res.status(500).json({
      code: -1,
      message: '解析服务暂时不可用，请稍后重试',
      data: null
    })
  }
})

// 下载文件（返回Base64）
app.get('/api/download', async (req, res) => {
  const { url, type = 'video' } = req.query

  if (!url) {
    return res.status(400).json({
      code: -1,
      message: '请提供下载链接',
      data: null
    })
  }

  try {
    console.log(`开始下载${type}:`, url)

    const response = await axios({
      method: 'get',
      url: url,
      responseType: 'arraybuffer',
      timeout: 120000,
      maxContentLength: 100 * 1024 * 1024,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive'
      }
    })

    const buffer = Buffer.from(response.data)
    const base64Data = buffer.toString('base64')
    
    const isImage = type === 'image' || type === 'cover'
    const ext = isImage ? 'jpg' : 'mp4'
    const mimeType = isImage ? 'image/jpeg' : 'video/mp4'

    console.log(`${type}下载成功，大小:`, buffer.length, '字节')

    res.json({
      code: 0,
      message: '下载成功',
      data: {
        base64: base64Data,
        type: type,
        ext: ext,
        mimeType: mimeType,
        size: buffer.length
      }
    })
  } catch (error) {
    console.error('下载失败:', error.message)
    res.status(500).json({
      code: -1,
      message: '下载失败: ' + error.message,
      data: null
    })
  }
})

// 检测平台
function detectPlatform(url) {
  if (url.includes('douyin') || url.includes('iesdouyin')) {
    return 'douyin'
  }
  if (url.includes('kuaishou')) {
    return 'kuaishou'
  }
  return null
}

// Vercel 导出
module.exports = app
