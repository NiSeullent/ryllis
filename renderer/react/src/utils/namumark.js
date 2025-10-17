/**
 * 나무마크 파서 (Namumark Parser)
 * PHP namumark 구현을 참고하여 JavaScript로 작성
 * 참고: https://github.com/Oriwiki/php-namumark-mediawiki
* 
 * Copyright (C) 2015 koreapyj koreapyj0@gmail.com
 * Ported to JavaScript (2025)
 */

class NamumarkParser {
  constructor(titleSlugMap = {}) {
    this.toc = []
    this.footnotes = []
    this.footnoteCount = 0
    this.categories = []
    this.prefix = '/wiki'
    this.titleSlugMap = titleSlugMap
  }

  /**
   * HTML 이스케이프
   */
  escapeHtml(text) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    }
    return text.replace(/[&<>"']/g, m => map[m])
  }

  /**
   * HTML 디코드
   */
  decodeHtml(text) {
    const map = {
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&#039;': "'"
    }
    return text.replace(/&(?:amp|lt|gt|quot|#039);/g, m => map[m])
  }

  /**
   * 각주 추가
   */
  insertFootnote(text, id = null) {
    if (!id) {
      id = String(++this.footnoteCount)
      const fnId = id
      this.footnotes.push({ id: fnId, text, count: 1 })
      return fnId
    }

    // 이름이 있는 각주
    const existing = this.footnotes.find(fn => fn.id === id)
    if (existing) {
      existing.count++
      if (text.trim()) {
        existing.text = text
      }
      return `${id}-${existing.count}`
    }

    this.footnotes.push({ id, text, count: 1 })
    return `${id}-1`
  }

  /**
   * 각주 출력
   */
  printFootnotes() {
    if (this.footnotes.length === 0) return ''

    let result = '<hr><ol class="wiki-footnote">'
    for (const fn of this.footnotes) {
      result += '<li>'
      if (fn.count > 1) {
        result += `[${fn.id}] `
        for (let i = 0; i < fn.count; i++) {
          const label = String.fromCharCode(65 + i) // A, B, C...
          result += `<a id="fn-${this.escapeHtml(fn.id)}-${i + 1}" href="#rfn-${encodeURIComponent(fn.id)}-${i + 1}">${label}</a> `
        }
      } else {
        result += `<a id="fn-${this.escapeHtml(fn.id)}" href="#rfn-${fn.id}">[${fn.id}]</a> `
      }
      result += this.formatParser(fn.text)
      result += '</li>'
    }
    result += '</ol>'
    return result
  }

  /**
   * TOC 추가
   */
  insertToc(text, level, path = '') {
    const arr = this.toc
    
    if (arr.length === 0) {
      arr.push({ name: text, level, children: [] })
      return path + '1'
    }

    const last = arr[arr.length - 1]
    const readableId = arr.length + 1

    if (arr[0].level >= level) {
      arr.push({ name: text, level, children: [] })
      return path + readableId
    }

    return this.insertTocRecursive(last.children, text, level, path + arr.length + '.')
  }

  insertTocRecursive(arr, text, level, path) {
    if (arr.length === 0) {
      arr.push({ name: text, level, children: [] })
      return path + '1'
    }

    const last = arr[arr.length - 1]
    const readableId = arr.length + 1

    if (arr[0].level >= level) {
      arr.push({ name: text, level, children: [] })
      return path + readableId
    }

    return this.insertTocRecursive(last.children, text, level, path + arr.length + '.')
  }

  /**
   * 매크로 처리
   */
  processMacro(text) {
    const lowerText = text.toLowerCase()

    // [br] - 줄바꿈
    if (lowerText === 'br') {
      return '<br>'
    }

    // [clearfix] - 플로트 해제
    if (lowerText === 'clearfix') {
      return '<div style="clear: both;"></div>'
    }

    // [date] - 현재 날짜
    if (lowerText === 'date') {
      const now = new Date()
      return now.toISOString().split('T')[0]
    }

    // [datetime] - 현재 날짜와 시간
    if (lowerText === 'datetime') {
      return new Date().toISOString().replace('T', ' ').substring(0, 19)
    }

    // [목차] or [tableofcontents]
    if (lowerText === '목차' || lowerText === 'tableofcontents') {
      return this.printToc()
    }

    // [각주] or [footnote]
    if (lowerText === '각주' || lowerText === 'footnote') {
      return this.printFootnotes()
    }

    // [age(YYYY-MM-DD)] - 나이 계산
    const ageMatch = text.match(/^age\((\d{4})-(\d{2})-(\d{2})\)$/i)
    if (ageMatch) {
      const birthYear = parseInt(ageMatch[1])
      const birthMonth = parseInt(ageMatch[2])
      const birthDay = parseInt(ageMatch[3])
      const today = new Date()
      const birthDate = new Date(birthYear, birthMonth - 1, birthDay)
      
      let age = today.getFullYear() - birthDate.getFullYear()
      const monthDiff = today.getMonth() - birthDate.getMonth()
      
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--
      }
      
      return age.toString()
    }

    // [dday(YYYY-MM-DD)] - D-day 계산
    const ddayMatch = text.match(/^dday\((\d{4})-(\d{2})-(\d{2})\)$/i)
    if (ddayMatch) {
      const targetYear = parseInt(ddayMatch[1])
      const targetMonth = parseInt(ddayMatch[2])
      const targetDay = parseInt(ddayMatch[3])
      const today = new Date()
      const targetDate = new Date(targetYear, targetMonth - 1, targetDay)
      
      const diffTime = targetDate.getTime() - today.getTime()
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
      
      if (diffDays === 0) return 'D-day'
      if (diffDays > 0) return `D-${diffDays}`
      return `D+${Math.abs(diffDays)}`
    }

    // [include(문서명)] - 문서 삽입
    const includeMatch = text.match(/^include\((.+)\)$/i)
    if (includeMatch) {
      const pageName = includeMatch[1].trim()
      return `<div class="wiki-include">[include: ${this.escapeHtml(pageName)}]</div>`
    }

    // [youtube(ID)] - 유튜브 삽입
    const youtubeMatch = text.match(/^youtube\(([^,\)]+)(?:,width=(\d+))?(?:,height=(\d+))?\)$/i)
    if (youtubeMatch) {
      const videoId = youtubeMatch[1]
      const width = youtubeMatch[2] || '640'
      const height = youtubeMatch[3] || '360'
      return `<iframe width="${width}" height="${height}" src="https://www.youtube.com/embed/${videoId}" frameborder="0" allowfullscreen></iframe>`
    }

    // [*] or [*name] - 각주
    const footnoteMatch = text.match(/^\*([^ ]*)(?: (.+))?$/)
    if (footnoteMatch) {
      const fnName = footnoteMatch[1] || null
      const fnText = footnoteMatch[2] || ''
      const fnId = this.insertFootnote(fnText, fnName)
      const preview = fnText.replace(/<[^>]+>/g, '').replace(/"/g, '\\"')
      return `<a id="rfn-${this.escapeHtml(fnId)}" class="wiki-fn" href="#fn-${encodeURIComponent(fnId)}" title="${preview}">[${fnName || fnId}]</a>`
    }

    // 기타 매크로는 그대로 반환
    return `[${text}]`
  }

  /**
   * 목차(TOC) 출력
   */
  printToc() {
    if (this.toc.length === 0) {
      return '<div class="wiki-toc"><strong>목차</strong><div class="wiki-toc-indent">(목차 없음)</div></div>'
    }

    let html = '<div class="wiki-toc"><strong>목차</strong>'
    html += this.printTocRecursive(this.toc, '')
    html += '</div>'
    return html
  }

  printTocRecursive(items, prefix) {
    if (items.length === 0) return ''

    let html = '<div class="wiki-toc-indent">'
    items.forEach((item, index) => {
      const num = prefix + (index + 1)
      html += `<div><a href="#s-${num}">${num}</a>. ${item.name}</div>`
      if (item.children && item.children.length > 0) {
        html += this.printTocRecursive(item.children, num + '.')
      }
    })
    html += '</div>'
    return html
  }

  /**
   * 링크 처리
   */
  processLink(text) {
    const parts = text.split('|')
    const target = parts[0].trim()
    const display = parts[1] ? parts[1].trim() : target

    // 외부 링크
    if (/^https?:\/\//.test(target)) {
      // 이미지 파일인 경우 이미지로 표시
      if (/\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i.test(target)) {
        return this.processImageLink(target, display)
      }
      return `<a href="${target}" class="external" target="_blank" rel="noopener noreferrer">${this.formatParser(display)}</a>`
    }

    // 분류
    const categoryMatch = target.match(/^분류:(.+)$/)
    if (categoryMatch) {
      this.categories.push(categoryMatch[1])
      return ' '
    }

    // 파일 (이미지)
    const fileMatch = target.match(/^파일:(.+)$/)
    if (fileMatch) {
      return this.processFileLink(fileMatch[1], parts.slice(1).join('|'))
    }

    // 내부 링크
    // titleSlugMap에 해당 제목이 있으면 그 slug를 사용, 없으면 기본 변환 사용
    let linkSlug
    if (this.titleSlugMap && this.titleSlugMap[target]) {
      linkSlug = this.titleSlugMap[target]
    } else {
      linkSlug = target.toLowerCase().replace(/\s+/g, '-')
    }
    return `<a href="${this.prefix}/${encodeURIComponent(linkSlug)}">${this.formatParser(display)}</a>`
  }

  /**
   * 파일(이미지) 링크 처리
   */
  processFileLink(filename, options) {
    // 옵션 파싱 (width, height, align 등)
    const params = {}
    if (options) {
      const optionParts = options.split('&')
      optionParts.forEach(opt => {
        const [key, value] = opt.split('=')
        if (key && value) {
          params[key.trim().toLowerCase()] = value.trim()
        }
      })
    }

    let style = ''
    let styleArray = []
    
    if (params.width) {
      styleArray.push(`width: ${params.width}${/^\d+$/.test(params.width) ? 'px' : ''}`)
    }
    if (params.height) {
      styleArray.push(`height: ${params.height}${/^\d+$/.test(params.height) ? 'px' : ''}`)
    }
    if (params.align) {
      if (params.align === 'center') {
        styleArray.push('display: block', 'margin: 0 auto')
      } else {
        styleArray.push(`float: ${params.align}`)
      }
    }

    if (styleArray.length > 0) {
      style = ` style="${styleArray.join('; ')}"`
    }

    // 실제 이미지 URL (실제 서비스에서는 파일 서버 경로)
    const imageUrl = `/files/${encodeURIComponent(filename)}`
    
    return `<img src="${imageUrl}" alt="${this.escapeHtml(filename)}"${style} class="wiki-image">`
  }

  /**
   * 외부 이미지 링크 처리
   */
  processImageLink(url, options) {
    const params = {}
    
    // URL에서 쿼리 파라미터 추출
    const urlParts = url.split('?')
    const baseUrl = urlParts[0]
    
    if (urlParts[1]) {
      urlParts[1].split('&').forEach(param => {
        const [key, value] = param.split('=')
        if (key && value) {
          params[key.toLowerCase()] = value
        }
      })
    }

    let style = ''
    let styleArray = []
    
    if (params.width) {
      styleArray.push(`width: ${params.width}${/^\d+$/.test(params.width) ? 'px' : ''}`)
    }
    if (params.height) {
      styleArray.push(`height: ${params.height}${/^\d+$/.test(params.height) ? 'px' : ''}`)
    }
    if (params.align && params.align !== 'center') {
      styleArray.push(`float: ${params.align}`)
    } else if (params.align === 'center') {
      styleArray.push('display: block', 'margin: 0 auto')
    }

    if (styleArray.length > 0) {
      style = ` style="${styleArray.join('; ')}"`
    }

    return `<img src="${baseUrl}" alt="외부 이미지"${style} class="wiki-image">`
  }

  /**
   * 인라인 문법 처리
   */
  formatParser(text) {
    if (!text) return ''

    // raw text를 그대로 처리
    const len = text.length
    let i = 0
    let output = ''

    while (i < len) {
      // '''굵게'''
      if (text.substr(i, 3) === "'''") {
        const closePos = text.indexOf("'''", i + 3)
        if (closePos !== -1) {
          const inner = text.substring(i + 3, closePos)
          output += `<strong>${this.formatParser(inner)}</strong>`
          i = closePos + 3
          continue
        }
      }

      // ''기울임''
      if (text.substr(i, 2) === "''" && text.substr(i, 3) !== "'''") {
        const closePos = text.indexOf("''", i + 2)
        if (closePos !== -1 && text.substr(closePos, 3) !== "'''") {
          const inner = text.substring(i + 2, closePos)
          output += `<em>${this.formatParser(inner)}</em>`
          i = closePos + 2
          continue
        }
      }

      // ~~취소선~~ 또는 --취소선--
      if (text.substr(i, 2) === '~~') {
        const closePos = text.indexOf('~~', i + 2)
        if (closePos !== -1) {
          const inner = text.substring(i + 2, closePos)
          output += `<del>${this.formatParser(inner)}</del>`
          i = closePos + 2
          continue
        }
      }
      if (text.substr(i, 2) === '--') {
        const closePos = text.indexOf('--', i + 2)
        if (closePos !== -1) {
          const inner = text.substring(i + 2, closePos)
          output += `<del>${this.formatParser(inner)}</del>`
          i = closePos + 2
          continue
        }
      }

      // __밑줄__
      if (text.substr(i, 2) === '__') {
        const closePos = text.indexOf('__', i + 2)
        if (closePos !== -1) {
          const inner = text.substring(i + 2, closePos)
          output += `<u>${this.formatParser(inner)}</u>`
          i = closePos + 2
          continue
        }
      }

      // ^^위첨자^^
      if (text.substr(i, 2) === '^^') {
        const closePos = text.indexOf('^^', i + 2)
        if (closePos !== -1) {
          const inner = text.substring(i + 2, closePos)
          output += `<sup>${this.formatParser(inner)}</sup>`
          i = closePos + 2
          continue
        }
      }

      // ,,아래첨자,,
      if (text.substr(i, 2) === ',,') {
        const closePos = text.indexOf(',,', i + 2)
        if (closePos !== -1) {
          const inner = text.substring(i + 2, closePos)
          output += `<sub>${this.formatParser(inner)}</sub>`
          i = closePos + 2
          continue
        }
      }

      // {{{코드 또는 색상}}}
      if (text.substr(i, 3) === '{{{') {
        const closePos = text.indexOf('}}}', i + 3)
        if (closePos !== -1) {
          const inner = text.substring(i + 3, closePos)
          
          // {{{#색상 텍스트}}}
          const colorMatch = inner.match(/^#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{6}|[A-Za-z]+) (.*)$/)
          if (colorMatch) {
            const color = /^[A-Fa-f0-9]{3}|[A-Fa-f0-9]{6}$/.test(colorMatch[1]) 
              ? '#' + colorMatch[1] 
              : colorMatch[1]
            output += `<span style="color: ${color}">${this.formatParser(colorMatch[2])}</span>`
            i = closePos + 3
            continue
          }

          // {{{+크기 텍스트}}}
          const sizeMatch = inner.match(/^\+([1-5]) (.*)$/)
          if (sizeMatch) {
            output += `<span class="wiki-size-${sizeMatch[1]}">${this.formatParser(sizeMatch[2])}</span>`
            i = closePos + 3
            continue
          }

          // 일반 코드
          output += `<code>${this.escapeHtml(inner)}</code>`
          i = closePos + 3
          continue
        }
      }

      // [[링크]]
      if (text.substr(i, 2) === '[[') {
        const closePos = text.indexOf(']]', i + 2)
        if (closePos !== -1) {
          const inner = text.substring(i + 2, closePos)
          output += this.processLink(inner)
          i = closePos + 2
          continue
        }
      }

      // [매크로]
      if (text[i] === '[') {
        const closePos = text.indexOf(']', i + 1)
        if (closePos !== -1 && closePos - i < 100) { // 매크로는 길지 않음
          const inner = text.substring(i + 1, closePos)
          // 매크로인지 확인 (간단한 체크)
          if (!/\s/.test(inner) || inner.startsWith('*')) {
            output += this.processMacro(inner)
            i = closePos + 1
            continue
          }
        }
      }

      // 일반 문자는 이스케이프 처리
      output += this.escapeHtml(text[i])
      i++
    }

    return output
  }

  /**
   * 리스트 파싱
   */
  parseList(lines, startIndex) {
    const items = []
    let i = startIndex

    while (i < lines.length) {
      const line = lines[i]
      
      // 리스트 아이템 패턴: 공백 + (*, 1., A., a., I., i.) + 내용
      const match = line.match(/^( *)([*]|1\.|A\.|a\.|I\.|i\.)\s+(.+)$/)
      if (!match) break

      const indent = match[1].length
      const marker = match[2]
      const content = match[3]

      let listType = 'ul'
      let listClass = ''

      if (marker === '*') {
        listType = 'ul'
      } else if (marker === '1.') {
        listType = 'ol'
        listClass = 'decimal'
      } else if (marker === 'A.') {
        listType = 'ol'
        listClass = 'upper-alpha'
      } else if (marker === 'a.') {
        listType = 'ol'
        listClass = 'lower-alpha'
      } else if (marker === 'I.') {
        listType = 'ol'
        listClass = 'upper-roman'
      } else if (marker === 'i.') {
        listType = 'ol'
        listClass = 'lower-roman'
      }

      items.push({ indent, listType, listClass, content: this.formatParser(content) })
      i++
    }

    if (items.length === 0) return { html: '', nextIndex: startIndex }

    // 간단한 중첩 리스트 생성
    const listType = items[0].listType
    const listClass = items[0].listClass
    const classAttr = listClass ? ` class="${listClass}"` : ''
    
    let html = `<${listType}${classAttr}>`
    for (const item of items) {
      html += `<li>${item.content}</li>`
    }
    html += `</${listType}>`

    return { html, nextIndex: i }
  }

  /**
   * 인용구 파싱
   */
  parseBlockquote(lines, startIndex) {
    const content = []
    let i = startIndex

    while (i < lines.length) {
      const line = lines[i]
      if (!line.trim().startsWith('>')) break

      const text = line.replace(/^>+\s?/, '')
      if (text) {
        content.push(this.formatParser(text))
      }
      i++
    }

    const html = `<blockquote><p>${content.join(' ')}</p></blockquote>`
    return { html, nextIndex: i }
  }

  /**
   * 테이블 파싱 (고급 기능 지원)
   */
  parseTable(lines, startIndex) {
    const rows = []
    let i = startIndex
    let tableStyle = ''
    let tableClass = 'wiki-table'

    while (i < lines.length) {
      const line = lines[i].trim()
      if (!line.startsWith('||')) break

      // ||셀1||셀2|| 형식 파싱
      const cells = []
      let cellStart = 2
      let j = 2
      let rowStyle = ''

      while (j < line.length) {
        if (line.substr(j, 2) === '||') {
          const cellContent = line.substring(cellStart, j).trim()
          cells.push(cellContent)
          cellStart = j + 2
          j += 2
        } else {
          j++
        }
      }

      if (cells.length > 0) {
        const cellsData = []
        let skipCells = 0

        cells.forEach((cell, idx) => {
          if (skipCells > 0) {
            skipCells--
            return
          }

          const cellData = this.parseTableCell(cell)
          
          // 가로 병합 (빈 셀)
          if (cellData.content === '') {
            if (cellsData.length > 0) {
              cellsData[cellsData.length - 1].colspan++
            }
            return
          }

          // rowbgcolor 처리
          if (cellData.options.rowbgcolor) {
            rowStyle = ` style="background-color: ${cellData.options.rowbgcolor}"`
          }

          // table 옵션 처리
          if (cellData.options.tablewidth) {
            tableStyle = ` style="width: ${cellData.options.tablewidth}"`
          }
          if (cellData.options.tablealign) {
            if (cellData.options.tablealign === 'center') {
              tableStyle += ` style="margin: 0 auto"`
            }
          }

          cellsData.push(cellData)
        })

        const cellsHtml = cellsData.map(cellData => {
          let attrs = []
          let styles = []

          if (cellData.colspan > 1) {
            attrs.push(`colspan="${cellData.colspan}"`)
          }
          if (cellData.rowspan > 1) {
            attrs.push(`rowspan="${cellData.rowspan}"`)
          }
          if (cellData.align) {
            styles.push(`text-align: ${cellData.align}`)
          }
          if (cellData.bgcolor) {
            styles.push(`background-color: ${cellData.bgcolor}`)
          }
          if (cellData.width) {
            styles.push(`width: ${cellData.width}`)
          }
          if (cellData.height) {
            styles.push(`height: ${cellData.height}`)
          }

          const styleAttr = styles.length > 0 ? ` style="${styles.join('; ')}"` : ''
          const attrStr = attrs.length > 0 ? ' ' + attrs.join(' ') : ''

          return `<td${attrStr}${styleAttr}>${this.formatParser(cellData.content)}</td>`
        }).join('')

        rows.push(`<tr${rowStyle}>${cellsHtml}</tr>`)
      }
      i++
    }

    if (rows.length === 0) return { html: '', nextIndex: startIndex }

    const html = `<table class="${tableClass}"${tableStyle}>${rows.join('')}</table>`
    return { html, nextIndex: i }
  }

  /**
   * 테이블 셀 파싱
   */
  parseTableCell(cell) {
    const result = {
      content: cell,
      colspan: 1,
      rowspan: 1,
      align: null,
      bgcolor: null,
      width: null,
      height: null,
      options: {}
    }

    // <옵션> 형태의 셀 옵션 처리
    const optionRegex = /<([^>]+)>/g
    let match

    while ((match = optionRegex.exec(cell)) !== null) {
      const option = match[1].trim()

      // 정렬
      if (option === ':') {
        result.align = 'center'
      } else if (option === '(') {
        result.align = 'left'
      } else if (option === ')') {
        result.align = 'right'
      }
      // 가로 병합 <-n>
      else if (option.match(/^-(\d+)$/)) {
        result.colspan = parseInt(option.substring(1))
      }
      // 세로 병합 <|n>
      else if (option.match(/^\|(\d+)$/)) {
        result.rowspan = parseInt(option.substring(1))
      }
      // 배경색 <#색상코드> or <색상명>
      else if (option.match(/^#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$/)) {
        result.bgcolor = option
      } else if (option.match(/^[A-Za-z]+$/)) {
        result.bgcolor = option
      }
      // key=value 형태
      else if (option.includes('=')) {
        const [key, value] = option.split('=').map(s => s.trim())
        const lowerKey = key.toLowerCase()
        
        if (lowerKey === 'bgcolor') {
          result.bgcolor = value
        } else if (lowerKey === 'width') {
          result.width = /^\d+$/.test(value) ? value + 'px' : value
        } else if (lowerKey === 'height') {
          result.height = /^\d+$/.test(value) ? value + 'px' : value
        } else if (lowerKey === 'rowbgcolor') {
          result.options.rowbgcolor = value
        } else if (lowerKey === 'tablewidth') {
          result.options.tablewidth = /^\d+$/.test(value) ? value + 'px' : value
        } else if (lowerKey === 'tablealign') {
          result.options.tablealign = value
        }
      }
    }

    // 옵션 제거하고 실제 내용만 추출
    result.content = cell.replace(/<[^>]+>/g, '').trim()

    return result
  }

  /**
   * 코드 블록 및 틀 파싱
   */
  parseCodeBlock(lines, startIndex) {
    const firstLine = lines[startIndex].trim()
    const content = []
    let i = startIndex + 1

    // 틀 문법 확인: {{{#!...
    const templateMatch = firstLine.match(/^\{\{\{#!(\w+)(.*)$/)
    
    if (templateMatch) {
      const templateType = templateMatch[1].toLowerCase()
      const templateArgs = templateMatch[2].trim()

      // 내용 수집
      while (i < lines.length) {
        const line = lines[i]
        if (line.trim() === '}}}') {
          i++
          break
        }
        content.push(line)
        i++
      }

      // 틀 타입별 처리
      return this.processTemplate(templateType, templateArgs, content, i)
    }

    // 일반 코드 블록
    while (i < lines.length) {
      const line = lines[i]
      if (line.trim() === '}}}') {
        i++
        break
      }
      content.push(line)
      i++
    }

    const codeContent = content.map(l => this.escapeHtml(l)).join('\n')
    const html = `<pre><code>${codeContent}</code></pre>`
    return { html, nextIndex: i }
  }

  /**
   * 틀(Template) 처리
   */
  processTemplate(type, args, contentLines, nextIndex) {
    const content = contentLines.join('\n')

    switch (type) {
      case 'wiki':
        return this.processWikiTemplate(args, content, nextIndex)
      
      case 'folding':
        return this.processFoldingTemplate(args, content, nextIndex)
      
      case 'html':
        return this.processHtmlTemplate(content, nextIndex, args)
      
      case 'syntax':
        return this.processSyntaxTemplate(args, content, nextIndex)
      
      default:
        // 알 수 없는 틀은 일반 코드 블록으로 처리
        const escaped = this.escapeHtml(content)
        return { html: `<pre><code>${escaped}</code></pre>`, nextIndex }
    }
  }

  /**
   * wiki 스타일 틀 처리: {{{#!wiki style="..." class="..."}}}
   */
  processWikiTemplate(args, content, nextIndex) {
    let style = ''
    let className = 'wiki-template'

    // style 속성 추출
    const styleMatch = args.match(/style="([^"]+)"/)
    if (styleMatch) {
      style = ` style="${styleMatch[1]}"`
    }

    // class 속성 추출
    const classMatch = args.match(/class="([^"]+)"/)
    if (classMatch) {
      className = `wiki-template ${classMatch[1]}`
    }

    // 내용을 파싱 (재귀적으로 나무마크 파싱)
    const parsedContent = this.parseBlocks(content.split('\n'))

    const html = `<div class="${className}"${style}>${parsedContent}</div>`
    return { html, nextIndex }
  }

  /**
   * folding 틀 처리: {{{#!folding 제목 class="..."}}}
   */
  processFoldingTemplate(args, content, nextIndex) {
    let title = '펼치기 · 접기'
    let className = 'wiki-folding'

    // class 속성 추출
    const classMatch = args.match(/class="([^"]+)"/)
    if (classMatch) {
      className = `wiki-folding ${classMatch[1]}`
      // class 부분 제거하고 나머지를 title로
      title = args.replace(/class="[^"]+"/, '').trim() || '펼치기 · 접기'
    } else {
      title = args.trim() || '펼치기 · 접기'
    }
    
    // 내용을 파싱
    const parsedContent = this.parseBlocks(content.split('\n'))

    const html = `
      <details class="${className}">
        <summary class="wiki-folding-title">${this.escapeHtml(title)}</summary>
        <div class="wiki-folding-content">
          ${parsedContent}
        </div>
      </details>
    `
    return { html, nextIndex }
  }

  /**
   * HTML 틀 처리: {{{#!html class="..."}}}
   */
  processHtmlTemplate(content, nextIndex, args = '') {
    let className = 'wiki-html'

    // class 속성 추출
    const classMatch = args.match(/class="([^"]+)"/)
    if (classMatch) {
      className = `wiki-html ${classMatch[1]}`
    }

    // 보안상 이유로 제한적으로 허용
    // 위험한 태그와 속성 필터링
    const sanitized = this.sanitizeHtml(content)
    const html = `<div class="${className}">${sanitized}</div>`
    return { html, nextIndex }
  }

  /**
   * syntax 틀 처리: {{{#!syntax [언어] class="..."}}}
   */
  processSyntaxTemplate(args, content, nextIndex) {
    let language = ''
    let className = ''

    // class 속성 추출
    const classMatch = args.match(/class="([^"]+)"/)
    if (classMatch) {
      className = classMatch[1]
      // class 부분 제거하고 나머지를 language로
      language = args.replace(/class="[^"]+"/, '').trim()
    } else {
      language = args.trim()
    }

    const escaped = this.escapeHtml(content)
    const langClass = language ? `language-${language}` : ''
    const finalClass = [langClass, className].filter(Boolean).join(' ')
    
    const html = `<pre${className ? ` class="${className}"` : ''}><code class="${finalClass}">${escaped}</code></pre>`
    return { html, nextIndex }
  }

  /**
   * HTML 새니타이징 (기본적인 보안 처리)
   */
  sanitizeHtml(html) {
    // 위험한 태그 제거
    const dangerous = /<script|<iframe|<object|<embed|javascript:/gi
    if (dangerous.test(html)) {
      return this.escapeHtml(html)
    }
    
    // 제한적으로 HTML 허용
    return html
      .replace(/<script[^>]*>.*?<\/script>/gis, '')
      .replace(/on\w+\s*=/gi, '') // 이벤트 핸들러 제거
      .replace(/javascript:/gi, '')
  }

  /**
   * 라인 파싱
   */
  parseLine(line) {
    const trimmed = line.trim()

    // 주석
    if (trimmed.startsWith('##')) {
      return ''
    }

    // 제목 = 제목 =
    const headingMatch = trimmed.match(/^(={1,6})\s+(.+?)\s+\1\s*$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const text = this.formatParser(headingMatch[2])
      const id = this.insertToc(text, level)
      return `<h${level} id="s-${id}"><a name="s-${id}" href="#toc">${id}</a>. ${text}</h${level}>`
    }

    // 가로줄
    if (trimmed === '----') {
      return '<hr>'
    }

    // 일반 문단
    const formatted = this.formatParser(trimmed)
    return formatted ? `<p>${formatted}</p>` : ''
  }

  /**
   * 블록 파싱
   */
  parseBlocks(lines) {
    const result = []
    let i = 0

    while (i < lines.length) {
      const line = lines[i]
      const trimmed = line.trim()

      // 빈 줄
      if (!trimmed) {
        i++
        continue
      }

      // 리스트
      if (/^ *[*]/.test(line) || /^ *[1AaIi]\./.test(line)) {
        const listResult = this.parseList(lines, i)
        if (listResult.html) {
          result.push(listResult.html)
          i = listResult.nextIndex
          continue
        }
      }

      // 테이블
      if (trimmed.startsWith('||')) {
        const tableResult = this.parseTable(lines, i)
        if (tableResult.html) {
          result.push(tableResult.html)
          i = tableResult.nextIndex
          continue
        }
      }

      // 인용구
      if (trimmed.startsWith('>')) {
        const bqResult = this.parseBlockquote(lines, i)
        result.push(bqResult.html)
        i = bqResult.nextIndex
        continue
      }

      // 코드 블록
      if (trimmed === '{{{') {
        const codeResult = this.parseCodeBlock(lines, i)
        result.push(codeResult.html)
        i = codeResult.nextIndex
        continue
      }

      // 일반 라인
      const parsed = this.parseLine(line)
      if (parsed) {
        result.push(parsed)
      }
      i++
    }

    return result.join('\n')
  }

  /**
   * 나무마크를 HTML로 렌더링
   */
  render(text) {
    if (!text) return ''

    // 리다이렉트 처리
    const redirectMatch = text.match(/^#(?:redirect|넘겨주기)\s+(.+)$/im)
    if (redirectMatch) {
      const target = redirectMatch[1].trim()
      const targetSlug = target.toLowerCase().replace(/\s+/g, '-')
      return `<div class="wiki-redirect">
        <h2>⤷ 리다이렉트</h2>
        <p>이 문서는 <a href="${this.prefix}/${encodeURIComponent(targetSlug)}"><strong>${this.escapeHtml(target)}</strong></a>(으)로 리다이렉트됩니다.</p>
      </div>`
    }

    // 초기화
    this.toc = []
    this.footnotes = []
    this.footnoteCount = 0
    this.categories = []

    // 줄 단위로 분리 (이스케이프 하지 않음!)
    const lines = text.split('\n')

    // 블록 파싱
    let result = this.parseBlocks(lines)

    // 각주 추가
    result += this.printFootnotes()

    // 분류 추가
    if (this.categories.length > 0) {
      result += '<div class="wiki-category"><h2>분류</h2><ul>'
      for (const cat of this.categories) {
        result += `<li><a href="${this.prefix}/${encodeURIComponent('분류:' + cat)}">${this.escapeHtml(cat)}</a></li>`
      }
      result += '</ul></div>'
    }

    return result
  }
}

/**
 * 나무마크를 HTML로 변환하는 편의 함수
 * @param {string} text - 나무마크 텍스트
 * @param {Object} titleSlugMap - 제목-slug 매핑 객체 (선택사항)
 */
export function renderNamumark(text, titleSlugMap = {}) {
  const parser = new NamumarkParser(titleSlugMap)
  return parser.render(text)
}

export default NamumarkParser
