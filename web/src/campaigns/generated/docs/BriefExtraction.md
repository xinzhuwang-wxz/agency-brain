
# BriefExtraction

Structured fields extracted from brief_text by Doubao.

## Properties

Name | Type
------------ | -------------
`category` | string
`targetAudience` | string
`styleKeywords` | Array&lt;string&gt;
`budgetBand` | string
`deliverables` | Array&lt;string&gt;
`deadline` | Date

## Example

```typescript
import type { BriefExtraction } from ''

// TODO: Update the object below with actual values
const example = {
  "category": null,
  "targetAudience": null,
  "styleKeywords": null,
  "budgetBand": null,
  "deliverables": null,
  "deadline": null,
} satisfies BriefExtraction

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as BriefExtraction
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


