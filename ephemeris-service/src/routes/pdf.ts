import type { FastifyInstance } from 'fastify'
import puppeteer from 'puppeteer'

export async function pdfRoutes(app: FastifyInstance) {
  app.post('/pdf', async (request, reply) => {
    const { url } = request.body as { url: string }

    if (!url) {
      return reply.status(400).send({ error: 'url required' })
    }

    let browser
    try {
      browser = await puppeteer.launch({
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        headless: true,
      })
      const page = await browser.newPage()
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 })

      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' },
      })

      reply.header('Content-Type', 'application/pdf')
      return reply.send(pdf)
    } finally {
      await browser?.close()
    }
  })
}
