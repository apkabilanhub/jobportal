targetScope = 'resourceGroup'

@minLength(2)
@maxLength(12)
param prefix string = 'talentra'
param location string = resourceGroup().location
param registryName string
param imageTag string
param databaseHost string
param databaseName string = 'job_portal'
param databaseUser string
@secure()
param databasePassword string
@secure()
param jwtSecret string
@secure()
param refreshSecret string
@description('Existing subnet suitable for a Container Apps environment with access to MySQL.')
param infrastructureSubnetId string
@description('Comma-separated trusted ingress proxy CIDRs. Use only the actual proxy subnets.')
param trustedProxyCidrs string
param actionGroupId string = ''
param enableBoardSync bool = false
@secure()
param boardConfigJson string = ''

var suffix = take(uniqueString(resourceGroup().id), 6)
var apiName = '${prefix}-api-${suffix}'
var webName = '${prefix}-web-${suffix}'
var storageName = take('st${replace(prefix, '-', '')}${suffix}', 24)
var webOrigin = 'https://${webName}.${environment.properties.defaultDomain}'

resource registry 'Microsoft.ContainerRegistry/registries@2023-07-01' existing = {
  name: registryName
}

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${prefix}-pull-${suffix}'
  location: location
}

resource pullRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, identity.id, 'AcrPull')
  scope: registry
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${prefix}-logs-${suffix}'
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${prefix}-env-${suffix}'
  location: location
  properties: {
    vnetConfiguration: {
      infrastructureSubnetId: infrastructureSubnetId
      internal: false
    }
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  kind: 'StorageV2'
  sku: { name: 'Standard_LRS' }
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
  }
}
resource fileService 'Microsoft.Storage/storageAccounts/fileServices@2023-05-01' = {
  parent: storage
  name: 'default'
}
resource share 'Microsoft.Storage/storageAccounts/fileServices/shares@2023-05-01' = {
  parent: fileService
  name: 'resumes'
  properties: { shareQuota: 100 }
}
resource mount 'Microsoft.App/managedEnvironments/storages@2024-03-01' = {
  parent: environment
  name: 'resumes'
  properties: {
    azureFile: {
      accountName: storage.name
      accountKey: storage.listKeys().keys[0].value
      shareName: share.name
      accessMode: 'ReadWrite'
    }
  }
}

var registryConfig = [{ server: registry.properties.loginServer, identity: identity.id }]
var dbEnv = [
  { name: 'DB_HOST', value: databaseHost }
  { name: 'DB_NAME', value: databaseName }
  { name: 'DB_USER', value: databaseUser }
  { name: 'DB_PASSWORD', secretRef: 'db-password' }
  { name: 'DB_SSL', value: 'true' }
]
var dbSecret = { name: 'db-password', value: databasePassword }

resource api 'Microsoft.App/containerApps@2024-03-01' = {
  name: apiName
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${identity.id}': {} }
  }
  properties: {
    managedEnvironmentId: environment.id
    configuration: {
      ingress: { external: false, targetPort: 4000, transport: 'auto' }
      registries: registryConfig
      secrets: [
        dbSecret
        { name: 'jwt-secret', value: jwtSecret }
        { name: 'refresh-secret', value: refreshSecret }
      ]
    }
    template: {
      scale: { minReplicas: 1, maxReplicas: 1 }
      volumes: [{ name: 'resumes', storageType: 'AzureFile', storageName: mount.name }]
      containers: [{
        name: 'api'
        image: '${registry.properties.loginServer}/talentra-api:${imageTag}'
        resources: { cpu: json('0.5'), memory: '1Gi' }
        env: concat(dbEnv, [
          { name: 'NODE_ENV', value: 'production' }
          { name: 'PORT', value: '4000' }
          { name: 'JWT_SECRET', secretRef: 'jwt-secret' }
          { name: 'REFRESH_TOKEN_SECRET', secretRef: 'refresh-secret' }
          { name: 'CORS_ORIGINS', value: webOrigin }
          { name: 'TRUST_PROXY_CIDRS', value: trustedProxyCidrs }
          { name: 'UPLOAD_DIRECTORY', value: '/app/uploads' }
        ])
        volumeMounts: [{ volumeName: 'resumes', mountPath: '/app/uploads' }]
        probes: [
          { type: 'Liveness', httpGet: { path: '/api/health/live', port: 4000, scheme: 'HTTP' }, initialDelaySeconds: 10 }
          { type: 'Readiness', httpGet: { path: '/api/health/ready', port: 4000, scheme: 'HTTP' }, initialDelaySeconds: 10 }
        ]
      }]
    }
  }
  dependsOn: [pullRole]
}

resource web 'Microsoft.App/containerApps@2024-03-01' = {
  name: webName
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${identity.id}': {} }
  }
  properties: {
    managedEnvironmentId: environment.id
    configuration: {
      ingress: { external: true, targetPort: 80, transport: 'auto' }
      registries: registryConfig
    }
    template: {
      scale: { minReplicas: 1, maxReplicas: 2 }
      containers: [{
        name: 'web'
        image: '${registry.properties.loginServer}/talentra-web:${imageTag}'
        resources: { cpu: json('0.25'), memory: '0.5Gi' }
        env: [{ name: 'API_UPSTREAM', value: api.name }]
      }]
    }
  }
  dependsOn: [pullRole]
}

resource syncJob 'Microsoft.App/jobs@2024-03-01' = if (enableBoardSync) {
  name: '${prefix}-sync-${suffix}'
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${identity.id}': {} }
  }
  properties: {
    environmentId: environment.id
    configuration: {
      triggerType: 'Schedule'
      replicaTimeout: 1800
      replicaRetryLimit: 1
      scheduleTriggerConfig: { cronExpression: '0 */6 * * *', parallelism: 1, replicaCompletionCount: 1 }
      registries: registryConfig
      secrets: [dbSecret, { name: 'boards', value: boardConfigJson }]
    }
    template: {
      containers: [{
        name: 'sync'
        image: '${registry.properties.loginServer}/talentra-worker:${imageTag}'
        resources: { cpu: json('0.5'), memory: '1Gi' }
        env: concat(dbEnv, [{ name: 'JOB_BOARD_CONFIG_JSON', secretRef: 'boards' }])
      }]
    }
  }
  dependsOn: [pullRole]
}

resource errors 'Microsoft.Insights/metricAlerts@2018-03-01' = if (!empty(actionGroupId)) {
  name: '${prefix}-api-errors-${suffix}'
  location: 'global'
  properties: {
    severity: 2
    enabled: true
    scopes: [api.id]
    evaluationFrequency: 'PT5M'
    windowSize: 'PT5M'
    criteria: {
      'odata.type': 'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria'
      allOf: [{
        name: 'ServerErrors'
        metricNamespace: 'Microsoft.App/containerapps'
        metricName: 'Requests'
        operator: 'GreaterThan'
        timeAggregation: 'Total'
        threshold: 10
        criterionType: 'StaticThresholdCriterion'
        dimensions: [{ name: 'statusCodeCategory', operator: 'Include', values: ['5xx'] }]
      }]
    }
    actions: [{ actionGroupId: actionGroupId }]
  }
}

output portalUrl string = webOrigin
output apiAppName string = api.name
output webAppName string = web.name
