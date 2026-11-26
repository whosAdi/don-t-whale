import { describe, expect, test } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import Avatar from '../src/components/ui/Avatar.jsx'

describe('Avatar', () => {
  test('shows the saved profile picture', () => {
    const html = renderToStaticMarkup(createElement(Avatar, { src: 'data:image/png;base64,abc', name: 'Aria' }))
    expect(html).toContain('<img')
    expect(html).toContain('src="data:image/png;base64,abc"')
  })

  test('shows initials when no picture is saved', () => {
    const html = renderToStaticMarkup(createElement(Avatar, { name: 'Aria Lane' }))
    expect(html).toContain('AL')
    expect(html).not.toContain('<img')
  })
})
