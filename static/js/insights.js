/* ===========================================================
   VerifiNews - Insights Page JavaScript (Dashboard Edition)
   =========================================================== */

document.addEventListener("DOMContentLoaded", () => {
    const analysisData = JSON.parse(sessionStorage.getItem('analysisData') || '{}');
    
    if (!analysisData || !analysisData.confidence) {
        window.location.href = '/';
        return;
    }

    initializeInsights(analysisData);
});

function initializeInsights(data) {
    // Set article title
    const articleTitle = document.getElementById('articleTitle');
    if (data.input_text) {
        const truncated = data.input_text.substring(0, 150) + (data.input_text.length > 150 ? '...' : '');
        articleTitle.textContent = truncated;
    }

    renderRadialGauge(data);
    renderBreakdownChart(data);

    // Article Analysis — always render (works for both real and fake)
    renderSuspiciousSentences(data);

    // Contradiction card — only show when fake OR AI found contradictions
    const hasContradictions = (data.contradictions || []).length > 0;
    if (data.is_real === false || hasContradictions || data.gemini_reason) {
        document.getElementById('contradictionCard').style.display = 'block';
        renderContradictions(data);
    }
}

// ===== CARD 1: Radial Gauge Credibility =====
function renderRadialGauge(data) {
    const score = Math.round(data.confidence || 0);
    const isReal = data.is_real;

    // SVG arc math: 270° arc on r=85 → circumference portion
    const radius = 85;
    const fullCirc = 2 * Math.PI * radius;       // ~534.07
    const arcFraction = 270 / 360;                // 0.75
    const arcLength = fullCirc * arcFraction;     // ~400.55
    const gapLength = fullCirc - arcLength;       // ~133.52

    const fillAmount = arcLength * (1 - score / 100);

    // Animate the gauge fill
    const gaugeFill = document.getElementById('gaugeFill');
    // Set the dasharray to show only the 270° arc
    gaugeFill.setAttribute('stroke-dasharray', arcLength + ' ' + gapLength);
    // Start fully hidden
    gaugeFill.setAttribute('stroke-dashoffset', arcLength);

    setTimeout(() => {
        gaugeFill.style.transition = 'stroke-dashoffset 1.8s cubic-bezier(0.4,0,0.2,1)';
        gaugeFill.setAttribute('stroke-dashoffset', fillAmount);
    }, 200);

    // Set gauge color based on score
    const stop1 = document.getElementById('gaugeStop1');
    const stop2 = document.getElementById('gaugeStop2');
    if (score < 40) {
        stop1.setAttribute('stop-color', '#ef4444');
        stop2.setAttribute('stop-color', '#f87171');
    } else if (score < 70) {
        stop1.setAttribute('stop-color', '#fb923c');
        stop2.setAttribute('stop-color', '#fbbf24');
    } else {
        stop1.setAttribute('stop-color', '#22c55e');
        stop2.setAttribute('stop-color', '#34d399');
    }

    // Animate score number
    const gaugeText = document.getElementById('gaugeScoreText');
    animateNumber(gaugeText, 0, score, 1500, '%');

    // Meter bar
    const meterFill = document.getElementById('meterFill');
    setTimeout(() => {
        meterFill.style.width = score + '%';
        if (score < 40) {
            meterFill.style.background = 'linear-gradient(90deg, #ef4444, #f87171)';
        } else if (score < 70) {
            meterFill.style.background = 'linear-gradient(90deg, #fb923c, #fbbf24)';
        } else {
            meterFill.style.background = 'linear-gradient(90deg, #22c55e, #34d399)';
        }
    }, 300);

    // Verdict
    const verdictDisplay = document.getElementById('verdictDisplay');
    let icon, text, className;
    if (isReal === true) {
        icon = '✅'; text = 'Likely Real News'; className = 'verdict-real';
    } else if (isReal === false) {
        icon = '❌'; text = 'Likely Fake News'; className = 'verdict-fake';
    } else {
        icon = '⚠️'; text = 'Uncertain — Needs Verification'; className = 'verdict-uncertain';
    }
    verdictDisplay.innerHTML = `
        <span class="verdict-icon">${icon}</span>
        <span class="verdict-text ${className}">${text}</span>
    `;
}

// ===== CARD 2: Breakdown Chart =====
function renderBreakdownChart(data) {
    const ctx = document.getElementById('breakdownChart');
    
    // Use actual backend values with proper field names
    const mlScore = data.ml_confidence || 50;
    const newsScore = data.news_match_score || 0;
    const aiScore = data.gemini_confidence || 50;
    
    // Derive factors from real data
    const sourceReliability = newsScore > 0 ? newsScore : (data.news_total_results > 0 ? 40 : 20);
    const languageNeutrality = Math.min(mlScore * 0.9, 100);
    const evidenceCitations = newsScore > 0 ? Math.min(newsScore * 0.95, 100) : 25;
    const headlineAuthenticity = Math.min(mlScore * 0.88, 100);
    const claimVerification = aiScore;
    
    const chartData = {
        labels: [
            'Source Reliability',
            'Language Neutrality',
            'Evidence & Citations',
            'Headline Authenticity',
            'Claim Verification'
        ],
        datasets: [{
            label: 'Score',
            data: [
                sourceReliability,
                languageNeutrality,
                evidenceCitations,
                headlineAuthenticity,
                claimVerification
            ],
            backgroundColor: [
                'rgba(139, 92, 246, 0.2)',
                'rgba(59, 130, 246, 0.2)',
                'rgba(34, 197, 94, 0.2)',
                'rgba(251, 146, 60, 0.2)',
                'rgba(236, 72, 153, 0.2)'
            ],
            borderColor: [
                'rgba(139, 92, 246, 1)',
                'rgba(59, 130, 246, 1)',
                'rgba(34, 197, 94, 1)',
                'rgba(251, 146, 60, 1)',
                'rgba(236, 72, 153, 1)'
            ],
            borderWidth: 2,
            pointBackgroundColor: 'rgba(139, 92, 246, 1)',
            pointBorderColor: '#fff',
            pointHoverBackgroundColor: '#fff',
            pointHoverBorderColor: 'rgba(139, 92, 246, 1)'
        }]
    };
    
    new Chart(ctx, {
        type: 'radar',
        data: chartData,
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                r: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        stepSize: 20,
                        color: 'rgba(255, 255, 255, 0.6)',
                        backdropColor: 'transparent'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    pointLabels: {
                        color: 'rgba(255, 255, 255, 1)',
                        font: {
                            size: 12,
                            weight: '600'
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(17, 24, 39, 0.95)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: 'rgba(139, 92, 246, 0.5)',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                    callbacks: {
                        label: (context) => {
                            return context.parsed.r.toFixed(1) + '%';
                        }
                    }
                }
            }
        }
    });
    
    // Add legend
    const legendContainer = document.getElementById('breakdownLegend');
    const legendData = chartData.labels.map((label, index) => {
        return {
            label: label,
            value: Math.round(chartData.datasets[0].data[index]),
            color: chartData.datasets[0].borderColor[index]
        };
    });
    
    legendContainer.innerHTML = legendData.map(item => `
        <div class="breakdown-item">
            <div class="breakdown-label">
                <span class="breakdown-dot" style="background:${item.color}"></span>
                ${item.label}
            </div>
            <div class="breakdown-value">${item.value}%</div>
        </div>
    `).join('');
}

// ===== CARD 3: Trusted Sources =====
function renderTrustedSources(data) {
    const container = document.getElementById('trustedSourcesList');
    
    // Get news sources from data
    const newsArticles = data.news_sources?.articles || [];
    const groundingSources = data.gemini_grounding?.sources || [];
    
    // Combine and deduplicate sources
    let allSources = [];
    
    // Add news articles
    newsArticles.forEach(article => {
        allSources.push({
            publisher: article.source?.name || 'Unknown Source',
            title: article.title,
            summary: article.description || 'No description available',
            url: article.url,
            publishedAt: article.publishedAt,
            type: 'news'
        });
    });
    
    // Add grounding sources
    groundingSources.forEach(source => {
        allSources.push({
            publisher: extractDomain(source.url),
            title: source.title || 'Related Article',
            summary: source.snippet || 'Web source reference',
            url: source.url,
            type: 'web'
        });
    });
    
    // Limit to top 8 sources
    allSources = allSources.slice(0, 8);
    
    if (allSources.length === 0) {
        container.innerHTML = `
            <div class="no-sources">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <p>No related articles found from trusted sources</p>
                <span>This could indicate a novel or unverified claim</span>
            </div>
        `;
        return;
    }
    
    container.innerHTML = allSources.map(source => `
        <div class="source-mini-card">
            <div class="source-header">
                <div class="source-publisher">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/>
                        <path d="M18 14h-8"/>
                        <path d="M15 18h-5"/>
                        <path d="M10 6h8v4h-8V6Z"/>
                    </svg>
                    ${escapeHtml(source.publisher)}
                </div>
                ${source.type === 'news' ? '<span class="source-badge">News</span>' : '<span class="source-badge source-badge-web">Web</span>'}
            </div>
            <h4 class="source-title">${escapeHtml(source.title)}</h4>
            <p class="source-summary">${escapeHtml(source.summary)}</p>
            <a href="${source.url}" target="_blank" rel="noopener noreferrer" class="source-read-btn">
                <span>Read Article</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                    <polyline points="15 3 21 3 21 9"/>
                    <line x1="10" y1="14" x2="21" y2="3"/>
                </svg>
            </a>
        </div>
    `).join('');
}

// ===== CARD 4: Suspicious Sentences (Only for Fake) =====
function renderSuspiciousSentences(data) {
    const container = document.getElementById('articleTextAnalysis');
    const aiSentences = data.suspicious_sentences || [];

    let items = [];

    if (aiSentences.length > 0) {
        items = aiSentences.map(item => {
            const type = (item.type || 'neutral').toLowerCase();
            return { text: item.text || '', type, reason: item.reason || '' };
        });
    } else {
        // Fallback: basic keyword analysis when AI data is unavailable
        const text = data.input_text || '';
        const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
        items = sentences.map(s => {
            const analysis = analyzeSentenceFallback(s.trim().toLowerCase());
            return { text: s.trim(), type: analysis.type, reason: analysis.reason };
        });
    }

    container.innerHTML = '<ul class="analysis-bullet-list">' + items.map(item => {
        const type = item.type;
        const typeClass = (type === 'misleading' || type === 'unverified') ? 'highlight-misleading' :
                         (type === 'emotional' || type === 'exaggeration') ? 'highlight-emotional' :
                         'highlight-verified';
        const icon = type === 'neutral' ? '✅' :
                    type === 'misleading' ? '🔴' :
                    type === 'emotional' ? '🟠' :
                    type === 'exaggeration' ? '🟡' :
                    type === 'unverified' ? '🔴' : '⚪';
        const label = type === 'neutral' ? 'Neutral' :
                     type === 'misleading' ? 'Misleading' :
                     type === 'emotional' ? 'Emotional' :
                     type === 'exaggeration' ? 'Exaggeration' :
                     type === 'unverified' ? 'Unverified' : 'Info';

        return `
            <li class="analysis-bullet-item ${typeClass}">
                <div class="bullet-header">
                    <span class="bullet-icon">${icon}</span>
                    <span class="bullet-label">${label}</span>
                </div>
                <div class="bullet-text">${escapeHtml(item.text)}</div>
                ${item.reason ? `<div class="bullet-reason">${escapeHtml(item.reason)}</div>` : ''}
            </li>
        `;
    }).join('') + '</ul>';
}

function analyzeSentenceFallback(lower) {
    const emotional = ['shocking','unbelievable','breaking','urgent','amazing','terrible',
        'horrifying','outrageous','explosive','devastating','alarming','sensational',
        'terrifying','jaw-dropping','mind-blowing','scandalous','bombshell','horrific'];
    const exaggeration = ['always','never','everyone','nobody','all','none','completely',
        'totally','entire','whole','every single','absolutely','literally','100%','zero'];
    const suspicious = ['proves','confirms','exposed','exposed as','scientists say',
        'studies show','experts claim','sources confirm','insiders reveal','leaked documents',
        'secret plan','cover-up','they don\'t want you to know','mainstream media won\'t tell',
        'exposed the truth','what they\'re hiding'];

    const hasEmotional = emotional.some(w => lower.includes(w));
    const hasExaggeration = exaggeration.some(w => lower.includes(w));
    const hasSuspicious = suspicious.some(p => lower.includes(p));

    if ((hasEmotional && hasExaggeration) || hasSuspicious) {
        return { type: 'misleading', reason: '⚠️ Suspicious language patterns detected in this sentence' };
    } else if (hasEmotional || hasExaggeration) {
        return { type: 'emotional', reason: '⚠️ Emotional or exaggerated language detected' };
    }
    return { type: 'verified', reason: '✓ No obvious red flags detected' };
}

// ===== CARD 5: Contradictions (Only for Fake) =====
function renderContradictions(data) {
    const container = document.getElementById('contradictionsList');
    const aiContradictions = data.contradictions || [];

    let items = [];

    // Use AI-generated contradictions if available
    if (aiContradictions.length > 0) {
        items = aiContradictions.map(c => ({
            claim: c.claim || 'Claim in article',
            fact: c.fact || 'No details available',
            source: c.source || 'Fact-Check Sources',
            conclusion: c.conclusion || 'This claim conflicts with verified information'
        }));
    }

    // If AI returned no contradictions but we have a gemini reason, create one from it
    if (items.length === 0 && data.gemini_reason) {
        items.push({
            claim: data.input_text ? data.input_text.substring(0, 120) + (data.input_text.length > 120 ? '...' : '') : 'Primary claim',
            fact: data.gemini_reason,
            source: 'AI Semantic Analysis',
            conclusion: data.prediction === 'Fake' ? 'Claim likely misleading or unverified' : 'Claim could not be fully verified'
        });
    }

    // Deduplicate: remove items with identical or near-identical claims
    const seen = new Set();
    items = items.filter(item => {
        const key = item.claim.toLowerCase().trim().substring(0, 80);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });

    if (items.length === 0) {
        container.innerHTML = `
            <div class="no-contradictions">
                <p>No specific contradictions identified, but the overall analysis suggests this content may be misleading.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = items.map((item, index) => `
        <div class="contradiction-item">
            <div class="contradiction-header">
                <span class="contradiction-number">${index + 1}</span>
                <h4>Claim vs. Fact</h4>
            </div>
            <div class="contradiction-claim">
                <div class="claim-label">Article Claims:</div>
                <div class="claim-text">"${escapeHtml(item.claim)}"</div>
            </div>
            <div class="contradiction-fact">
                <div class="claim-label">Verified Fact:</div>
                <div class="fact-text">${escapeHtml(item.fact)}</div>
                <div class="fact-source">Source: ${escapeHtml(item.source)}</div>
            </div>
            <div class="contradiction-conclusion">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <strong>Conclusion:</strong> ${escapeHtml(item.conclusion)}
            </div>
        </div>
    `).join('');
}

// ===== Utility Functions =====
function animateNumber(element, start, end, duration, suffix) {
    suffix = suffix || '';
    const range = end - start;
    const increment = range / (duration / 16);
    let current = start;
    
    const timer = setInterval(() => {
        current += increment;
        if ((increment > 0 && current >= end) || (increment < 0 && current <= end)) {
            current = end;
            clearInterval(timer);
        }
        element.textContent = Math.round(current) + suffix;
    }, 16);
}

function extractDomain(url) {
    try {
        const domain = new URL(url).hostname;
        return domain.replace('www.', '').split('.')[0];
    } catch {
        return 'Web Source';
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}

function showTooltip(event, element) {
    event.stopPropagation();
    
    // Remove any existing tooltips
    document.querySelectorAll('.sentence-tooltip').forEach(t => t.remove());
    
    const tooltip = document.createElement('div');
    tooltip.className = 'sentence-tooltip';
    tooltip.textContent = element.dataset.tooltip;
    
    document.body.appendChild(tooltip);
    
    const rect = element.getBoundingClientRect();
    tooltip.style.top = (rect.top - tooltip.offsetHeight - 10) + 'px';
    tooltip.style.left = (rect.left + rect.width / 2 - tooltip.offsetWidth / 2) + 'px';
    
    // Remove tooltip on click outside
    setTimeout(() => {
        document.addEventListener('click', function removeTooltip() {
            tooltip.remove();
            document.removeEventListener('click', removeTooltip);
        });
    }, 100);
}
