import { z } from 'zod'

export const changelogSchema = z.object({
  releases: z.array(z.object({
    sequence: z.number().int().min(1).max(2147483647),
    version: z.string().trim().min(1),
    date: z.iso.date(),
    sections: z.array(z.object({
      title: z.string().trim().min(1),
      type: z.string().trim().min(1).optional(),
      items: z.array(z.string().trim().min(1)).min(1),
    })).min(1),
  })).min(1),
}).superRefine(({ releases }, context) => {
  const versions = new Set<string>()
  for (const [index, release] of releases.entries()) {
    if (versions.has(release.version)) {
      context.addIssue({
        code: 'custom',
        path: ['releases', index, 'version'],
        message: 'Cada versão deve ser única.',
      })
    }
    versions.add(release.version)
    if (index > 0 && releases[index - 1].sequence <= release.sequence) {
      context.addIssue({
        code: 'custom',
        path: ['releases', index, 'sequence'],
        message: 'As sequências devem estar em ordem decrescente.',
      })
    }
  }
})

export type Changelog = z.infer<typeof changelogSchema>
