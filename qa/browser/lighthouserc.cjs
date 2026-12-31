// Audit public pages only. Reports remain on disk; never upload to a public LHCI service.
module.exports = {
  ci: {
    collect: {
      startServerCommand: 'node serve.mjs',
      startServerReadyPattern: 'KYNEX QA loopback port',
      url: [
        'http://127.0.0.1:4173/apresentacao/',
        'http://127.0.0.1:4173/privacidade/',
        'http://127.0.0.1:4173/termos/',
        'http://127.0.0.1:4173/suporte/',
        'http://127.0.0.1:4173/status/',
      ],
      numberOfRuns: 1,
      settings: {
        chromeFlags: '--headless --no-sandbox',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['error', { minScore: 0.9 }],
        'categories:seo': ['error', { minScore: 0.8 }],
        'total-byte-weight': ['error', { maxNumericValue: 100000 }],
      },
    },
    upload: { target: 'filesystem', outputDir: './.lighthouseci/reports' },
  },
};
