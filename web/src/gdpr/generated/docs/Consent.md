
# Consent


## Properties

Name | Type
------------ | -------------
`essential` | boolean
`analytics` | boolean
`marketing` | boolean
`updatedAt` | Date

## Example

```typescript
import type { Consent } from ''

// TODO: Update the object below with actual values
const example = {
  "essential": null,
  "analytics": null,
  "marketing": null,
  "updatedAt": null,
} satisfies Consent

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as Consent
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


