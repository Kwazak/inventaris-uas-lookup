import React from 'react';
import { Result, Button, Card, Typography, Space, Alert } from 'antd';
import { 
  BugReport as BugOutlined, 
  Home as HomeOutlined, 
  Refresh as ReloadOutlined,
  Warning as WarningOutlined 
} from '@mui/icons-material';
import { getCurrentFactory, getFactoryInfo } from '../../services/api';

const { Paragraph, Text } = Typography;

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorCount: 0
    };
  }

  static getDerivedStateFromError(error) {
    // Update state so the next render will show the fallback UI
    return { hasError: true };
  }

  async componentDidCatch(error, errorInfo) {
    // Log error details
    console.error('=== ERROR BOUNDARY CAUGHT ERROR ===');
    console.error('Error:', error);
    console.error('Error Info:', errorInfo);
    console.error('Component Stack:', errorInfo.componentStack);

    // Get factory context
    const factoryId = getCurrentFactory();
    
    // Update state with basic error info first
    this.setState(prevState => ({
      error,
      errorInfo,
      errorCount: prevState.errorCount + 1,
      factoryContext: {
        factoryId,
        factoryName: `Factory ${factoryId}`,
        factoryUrl: null
      }
    }));

    // Try to get factory info asynchronously
    try {
      const factoryInfo = await getFactoryInfo();
      this.setState(prevState => ({
        ...prevState,
        factoryContext: {
          factoryId,
          factoryName: factoryInfo?.name || `Factory ${factoryId}`,
          factoryUrl: factoryInfo?.url || null
        }
      }));
    } catch (err) {
      console.warn('Could not fetch factory info in error boundary:', err);
    }

    // TODO: Send error to logging service
    // logErrorToService(error, errorInfo, factoryInfo);
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null
    });
  };

  handleGoHome = () => {
    window.location.href = '/dashboard';
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const { error, errorInfo, errorCount, factoryContext } = this.state;
      const isDevelopment = process.env.NODE_ENV === 'development';

      return (
        <div style={{ 
          minHeight: '100vh', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          background: '#f0f2f5',
          padding: '24px'
        }}>
          <Card 
            style={{ 
              maxWidth: 800, 
              width: '100%',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)' 
            }}
          >
            <Result
              status="error"
              icon={<BugOutlined style={{ color: '#ff4d4f' }} />}
              title="Oops! Something went wrong"
              subTitle={
                <Space direction="vertical" size="small">
                  <Text>
                    An unexpected error occurred in the application. 
                    {factoryContext && (
                      <> This happened in <Text strong>{factoryContext.factoryName}</Text>.</>
                    )}
                  </Text>
                  {errorCount > 1 && (
                    <Alert
                      message={`This error has occurred ${errorCount} times`}
                      type="warning"
                      showIcon
                      icon={<WarningOutlined />}
                    />
                  )}
                </Space>
              }
              extra={[
                <Button 
                  type="primary" 
                  key="home"
                  icon={<HomeOutlined />}
                  onClick={this.handleGoHome}
                >
                  Go to Dashboard
                </Button>,
                <Button 
                  key="reload"
                  icon={<ReloadOutlined />}
                  onClick={this.handleReload}
                >
                  Reload Page
                </Button>,
                <Button 
                  key="reset"
                  onClick={this.handleReset}
                >
                  Try Again
                </Button>
              ]}
            />

            {/* Error Details (Development Only) */}
            {isDevelopment && error && (
              <Card 
                title="Error Details (Development Mode)" 
                type="inner"
                style={{ marginTop: 24 }}
              >
                <Space direction="vertical" style={{ width: '100%' }} size="middle">
                  {/* Error Message */}
                  <div>
                    <Text strong>Error Message:</Text>
                    <Paragraph 
                      code 
                      style={{ 
                        background: '#fff1f0', 
                        padding: '12px',
                        marginTop: 8,
                        marginBottom: 0,
                        borderRadius: 4,
                        color: '#cf1322'
                      }}
                    >
                      {error.toString()}
                    </Paragraph>
                  </div>

                  {/* Factory Context */}
                  {factoryContext && (
                    <div>
                      <Text strong>Factory Context:</Text>
                      <Paragraph 
                        code 
                        style={{ 
                          background: '#f0f5ff', 
                          padding: '12px',
                          marginTop: 8,
                          marginBottom: 0,
                          borderRadius: 4
                        }}
                      >
                        Factory ID: {factoryContext.factoryId}<br/>
                        Factory Name: {factoryContext.factoryName}<br/>
                        Factory URL: {factoryContext.factoryUrl}
                      </Paragraph>
                    </div>
                  )}

                  {/* Component Stack */}
                  {errorInfo && errorInfo.componentStack && (
                    <div>
                      <Text strong>Component Stack:</Text>
                      <Paragraph 
                        code 
                        style={{ 
                          background: '#fafafa', 
                          padding: '12px',
                          marginTop: 8,
                          marginBottom: 0,
                          maxHeight: 200,
                          overflow: 'auto',
                          fontSize: '12px',
                          borderRadius: 4
                        }}
                      >
                        {errorInfo.componentStack}
                      </Paragraph>
                    </div>
                  )}
                </Space>
              </Card>
            )}
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
