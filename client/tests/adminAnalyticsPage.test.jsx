import { describe, expect, test } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { AnalyticsPage, SignalsPage } from '../src/pages/admin/Pages'

describe('admin analytics page', () => {
  test('shows its loading state before analytics data arrives', () => {
    expect(renderToStaticMarkup(<AnalyticsPage />)).toContain('Loading')
  })

  test('shows the signals loading state before data arrives', () => {
    expect(renderToStaticMarkup(<SignalsPage />)).toContain('Loading')
  })
})
