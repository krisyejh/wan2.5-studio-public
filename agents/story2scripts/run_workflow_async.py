import asyncio
import os
import time
from openai import AsyncOpenAI


class WorkflowAsyncCaller:
    """
    百炼工作流异步调用封装类
    基于OpenAI兼容的Responses API实现异步任务调用
    """
    
    def __init__(self, app_id, api_key=None):
        """
        初始化异步调用客户端
        
        参数:
            app_id: 百炼应用ID
            api_key: API密钥，如不提供则从环境变量DASHSCOPE_API_KEY读取
        """
        self.app_id = app_id
        self.api_key = api_key or os.getenv("DASHSCOPE_API_KEY")
        
        if not self.api_key:
            raise ValueError("未提供API Key，请设置环境变量DASHSCOPE_API_KEY或传入api_key参数")
        
        # OpenAI兼容模式的base_url
        self.base_url = f'https://dashscope.aliyuncs.com/api/v2/apps/agent/{self.app_id}/compatible-mode/v1/'
        
        # 初始化异步客户端
        self.client = AsyncOpenAI(api_key=self.api_key, base_url=self.base_url)
    
    async def create_task(self, input_text="", biz_params=None, **kwargs):
        """
        创建异步任务
        
        参数:
            input_text: 输入内容（字符串或消息数组）
            biz_params: 业务自定义参数（字典）
            **kwargs: 其他可选参数
        
        返回:
            task_id: 任务ID
        """
        # 构建请求参数
        params = {
            "input": input_text,
            "background": True
        }
        
        # 如果有biz_params，通过extra_body传递
        if biz_params:
            params["extra_body"] = {"biz_params": biz_params}
        
        # 添加其他参数
        params.update(kwargs)
        
        response = await self.client.responses.create(**params)
        return response.id
    
    async def query_task(self, task_id):
        """
        查询任务状态
        
        参数:
            task_id: 任务ID
        
        返回:
            response对象，包含status、output等字段
        """
        return await self.client.responses.retrieve(task_id)
    
    async def poll_task(self, task_id, interval=2, timeout=900):
        """
        轮询任务直到完成或超时
        
        参数:
            task_id: 任务ID
            interval: 查询间隔（秒）
            timeout: 超时时间（秒）
        
        返回:
            最终的response对象
        """
        start_time = time.time()
        
        while True:
            # 检查是否超时
            if time.time() - start_time > timeout:
                raise TimeoutError(f"任务轮询超时（{timeout}秒）")
            
            # 查询任务状态
            response = await self.query_task(task_id)
            status = response.status
            
            # 检查任务是否完成
            # 状态: queued, running, completed, failed, cancelled
            if status in ['completed', 'failed', 'cancelled']:
                return response
            
            # 等待后继续查询
            await asyncio.sleep(interval)
    
    async def run_and_wait(self, input_text="", biz_params=None, interval=2, timeout=900, **kwargs):
        """
        创建任务并等待结果（一站式调用）
        
        参数:
            input_text: 输入内容
            biz_params: 业务自定义参数（字典）
            interval: 轮询间隔（秒）
            timeout: 超时时间（秒）
            **kwargs: 其他可选参数
        
        返回:
            result: 结果文本（如果成功）
            status: 任务状态
            task_id: 任务ID
            response: 完整响应对象
        """
        # 创建任务
        task_id = await self.create_task(input_text, biz_params, **kwargs)
        
        # 轮询等待结果
        response = await self.poll_task(task_id, interval, timeout)
        
        # 提取结果
        status = response.status
        
        if status == 'completed':
            # 提取文本结果
            if response.output and response.output[0].content:
                result_text = response.output[0].content[0].text
                return result_text, status, task_id, response
            else:
                return None, status, task_id, response
        else:
            # 返回错误信息
            return None, status, task_id, response
    
    async def cancel_task(self, task_id):
        """
        取消任务
        
        参数:
            task_id: 任务ID
        
        返回:
            response对象
        """
        return await self.client.responses.cancel(task_id)


async def process_single_file(caller, file_path, index, total, max_retries=3):
    """
    处理单个文件（支持自动重试）
    
    参数:
        max_retries: 最大重试次数（默认3次）
    """
    print(f"[{index}/{total}] 开始处理: {os.path.basename(file_path)}")
    
    # 读取文件内容
    with open(file_path, 'r', encoding='utf-8') as f:
        file_content = f.read()
    
    # 重试逻辑
    for attempt in range(1, max_retries + 1):
        try:
            if attempt > 1:
                print(f"[{index}/{total}] 第 {attempt} 次重试: {os.path.basename(file_path)}")
            
            # 创建任务并等待结果
            result, status, task_id, response = await caller.run_and_wait(
                input_text="",
                biz_params={"file_content": file_content},
                interval=2,
                timeout=900
            )
            
            print(f"[{index}/{total}] 任务完成: {os.path.basename(file_path)} - 状态: {status}")
            
            if result:
                # 保存结果到文件
                output_dir = r'/Users/yejianhongali/Downloads/storyboards/output'
                os.makedirs(output_dir, exist_ok=True)
                
                base_name = os.path.splitext(os.path.basename(file_path))[0]
                output_file = os.path.join(output_dir, f"{base_name}_剧本.txt")
                
                with open(output_file, 'w', encoding='utf-8') as f:
                    f.write(result)
                
                print(f"[{index}/{total}] 结果已保存: {output_file}")
                return output_file, status
            else:
                # 如果状态是 failed 或 cancelled，且还有重试次数，继续重试
                if status in ['failed', 'cancelled'] and attempt < max_retries:
                    print(f"[{index}/{total}] 状态 {status}，准备重试...")
                    await asyncio.sleep(2)  # 等待2秒后重试
                    continue
                else:
                    print(f"[{index}/{total}] 处理失败: {os.path.basename(file_path)} - 状态: {status}")
                    return None, status
                    
        except TimeoutError as e:
            # 超时错误，自动重试
            if attempt < max_retries:
                print(f"[{index}/{total}] 超时错误，准备重试 ({attempt}/{max_retries})...")
                await asyncio.sleep(2)
                continue
            else:
                print(f"[{index}/{total}] 超时失败（已重试{max_retries}次）: {os.path.basename(file_path)}")
                return None, "timeout"
        except Exception as e:
            # 其他错误，自动重试
            if attempt < max_retries:
                print(f"[{index}/{total}] 发生错误: {str(e)}，准备重试 ({attempt}/{max_retries})...")
                await asyncio.sleep(2)
                continue
            else:
                print(f"[{index}/{total}] 处理失败（已重试{max_retries}次）: {os.path.basename(file_path)} - 错误: {str(e)}")
                return None, "error"
    
    # 所有重试都失败
    print(f"[{index}/{total}] 所有重试均失败: {os.path.basename(file_path)}")
    return None, "failed"


async def main():
    """
    批量并行处理多个文件
    """
    # 配置应用ID
    APP_ID = 'c37af886cf7b417491d399e8639120c3'
    
    # 要处理的文件列表
    file_paths = [
        r'/Users/yejianhongali/Downloads/storyboards/input/三生三世十里桃花_第1-5章.txt',
        r'/Users/yejianhongali/Downloads/storyboards/input/三生三世十里桃花_第6-10章.txt',
        r'/Users/yejianhongali/Downloads/storyboards/input/三生三世十里桃花_第11-15章.txt'
    ]
    
    # 过滤存在的文件
    existing_files = [f for f in file_paths if os.path.exists(f)]
    
    if not existing_files:
        print("错误: 没有找到可处理的文件")
        return
    
    # 检查是否已存在剧本文件
    output_dir = r'/Users/yejianhongali/Downloads/storyboards/output'
    already_exists = []
    
    for file_path in existing_files:
        base_name = os.path.splitext(os.path.basename(file_path))[0]
        output_file = os.path.join(output_dir, f"{base_name}_剧本.txt")
        if os.path.exists(output_file):
            already_exists.append(os.path.basename(output_file))
    
    # 如果有已存在的文件，提醒用户
    if already_exists:
        print(f"\n警告: 发现 {len(already_exists)} 个已存在的剧本文件:")
        for i, filename in enumerate(already_exists, 1):
            print(f"  {i}. {filename}")
        print("\n这些文件将被覆盖。")
        print("按 Ctrl+C 取消，或等待3秒后自动继续...\n")
        
        try:
            await asyncio.sleep(3)
        except KeyboardInterrupt:
            print("\n已取消处理")
            return
    
    print(f"=== 批量处理 {len(existing_files)} 个文件 ===")
    for i, f in enumerate(existing_files, 1):
        print(f"  {i}. {os.path.basename(f)}")
    print()
    
    # 初始化调用器
    caller = WorkflowAsyncCaller(app_id=APP_ID)
    
    # 并行处理所有文件（每个文件最多重试3次）
    tasks = [
        process_single_file(caller, file_path, i+1, len(existing_files), max_retries=3)
        for i, file_path in enumerate(existing_files)
    ]
    
    results = await asyncio.gather(*tasks)
    
    # 统计结果
    print("\n=== 处理完成 ===")
    success_count = sum(1 for r, s in results if r is not None)
    print(f"成功: {success_count}/{len(existing_files)}")


if __name__ == "__main__":
    asyncio.run(main())