
# PresignedUpload


## Properties

Name | Type
------------ | -------------
`id` | string
`uploadUrl` | string
`headers` | { [key: string]: string; }
`expiresAt` | Date

## Example

```typescript
import type { PresignedUpload } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "uploadUrl": null,
  "headers": null,
  "expiresAt": null,
} satisfies PresignedUpload

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as PresignedUpload
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


